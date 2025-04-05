require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { Pool } = require('pg'); // Import pg Pool
const OpenAI = require('openai'); // Import OpenAI library
const cors = require('cors'); // Import cors middleware

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_REALTIME_WS_BASE_URL = process.env.OPENAI_REALTIME_WS_BASE_URL;
const OPENAI_REALTIME_MODEL_ID = process.env.OPENAI_REALTIME_MODEL_ID;
const DATABASE_URL = process.env.DATABASE_URL;

if (!OPENAI_API_KEY || !OPENAI_REALTIME_WS_BASE_URL || !OPENAI_REALTIME_MODEL_ID || !DATABASE_URL) {
  console.error("Error: OPENAI_API_KEY, OPENAI_REALTIME_WS_BASE_URL, OPENAI_REALTIME_MODEL_ID, and DATABASE_URL must be set in the .env file.");
  process.exit(1);
}

// Setup PostgreSQL Pool
const pool = new Pool({
  connectionString: DATABASE_URL,
  // Add SSL configuration if required for your database connection
  // ssl: {
  //   rejectUnauthorized: false // Example for Heroku, adjust as needed
  // }
});

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Initialize OpenAI Client
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

const PORT = process.env.PORT || 3001; // Use port 3001 for the backend server

// --- Helper Functions ---

async function generateContextSummary(resumeText, jobDescriptionText) {
  console.log('Generating context summary using OpenAI...');
  const prompt = `
    Based on the following resume and job description, generate a very concise summary (1-2 sentences max) highlighting the candidate's key skills/experience relevant to the job requirements. This summary will be used to give context to an AI interviewer.

    Resume:
    ---
    ${resumeText}
    ---

    Job Description:
    ---
    ${jobDescriptionText}
    ---

    Concise Summary:
  `;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo", // Use a cost-effective model for summarization
      messages: [{ role: "user", content: prompt }],
      max_tokens: 100, // Limit summary length
      temperature: 0.5, // Keep summary factual
    });

    const summary = response.choices[0]?.message?.content?.trim();
    console.log('Generated Summary:', summary);
    return summary;
  } catch (error) {
    console.error('Error generating context summary with OpenAI:', error);
    return null; // Return null on error
  }
}

function calculateFeedback(transcript, startTime, endTime) {
  if (!transcript || !startTime || !endTime || endTime <= startTime) {
    return { transcript, fillerCount: 0, wpm: 0 };
  }

  const durationMinutes = (endTime - startTime) / 1000 / 60;

  // Simple Filler Word Count
  const fillerWords = ['um', 'uh', 'like', 'so', 'you know', 'actually', 'basically'];
  let fillerCount = 0;
  const words = transcript.toLowerCase().split(/\s+/);
  words.forEach(word => {
    // Basic check, might need refinement for punctuation
    const cleanWord = word.replace(/[.,!?]/g, '');
    if (fillerWords.includes(cleanWord)) {
      fillerCount++;
    }
  });

  // Words Per Minute (WPM)
  const wordCount = words.length;
  const wpm = durationMinutes > 0 ? Math.round(wordCount / durationMinutes) : 0;

  console.log(`Feedback Calculated: Duration=${durationMinutes.toFixed(2)}m, Words=${wordCount}, Fillers=${fillerCount}, WPM=${wpm}`);

  return {
    transcript,
    fillerCount,
    wpm,
    durationMinutes: durationMinutes.toFixed(2)
  };
}


// --- End Helper Functions ---


const app = express();

// Enable CORS for all origins (for development)
// TODO: Configure CORS more restrictively for production
app.use(cors());

app.use(express.json()); // Middleware to parse JSON request bodies

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

console.log('Setting up WebSocket server...');

wss.on('connection', (clientWs, req) => { // Added req to potentially log client IP if needed later
  const clientIp = req.socket.remoteAddress;
  console.log(`Client connected from ${clientIp}`);
  let openaiWs = null; // WebSocket connection to OpenAI for this client
  let sessionTranscript = ""; // Accumulate transcript for the session
  let sessionStartTime = null; // Track session start time for WPM
  let audioBufferQueue = []; // Buffer for audio chunks received before OpenAI connects
  let isConnectingToOpenAI = false; // Flag to indicate connection attempt is in progress
  let connectRetryTimeout = null; // Timeout handle for retries
  let connectRetryCount = 0; // Counter for retries
  const MAX_CONNECT_RETRIES = 3; // Max number of connection retries
  const CONNECT_RETRY_DELAY = 3000; // Delay between retries in ms

  const connectToOpenAI = async (clientSystemPrompt) => { // Accept system prompt as argument
    // Clear any pending retry timeouts
    if (connectRetryTimeout) {
      clearTimeout(connectRetryTimeout);
      connectRetryTimeout = null;
    }

    if (isConnectingToOpenAI || (openaiWs && openaiWs.readyState === WebSocket.OPEN)) {
      console.log('OpenAI connection attempt already in progress or established.');
      return;
    }
    isConnectingToOpenAI = true; // Set flag
    connectRetryCount = 0; // Reset retry count for new attempt sequence

    // Inform client we are starting the connection process
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: 'status', text: 'Connecting to AI Interviewer...' }));
    }

    // --- Start Connection Attempt Function ---
    const attemptConnection = () => {
      if (connectRetryCount > 0) {
        console.log(`Attempting OpenAI connection (Retry ${connectRetryCount}/${MAX_CONNECT_RETRIES})...`);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: 'status', text: `Connecting to AI Interviewer (Retry ${connectRetryCount}/${MAX_CONNECT_RETRIES})...` }));
        }
      }

      audioBufferQueue = []; // Clear buffer for new connection attempt
      // Reset session state only on the first attempt of a sequence
      if (connectRetryCount === 0) {
        sessionTranscript = "";
        sessionStartTime = Date.now(); // Record start time when connection to AI is initiated
      }

      const fullUrl = `${OPENAI_REALTIME_WS_BASE_URL}?model=${OPENAI_REALTIME_MODEL_ID}`;
      console.log(`Connecting to OpenAI Realtime API at: ${fullUrl}`);
      console.log(`Using system prompt: ${clientSystemPrompt}`); // Log the prompt being used

      // --- Create WebSocket Instance ---
      openaiWs = new WebSocket(fullUrl, {
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'OpenAI-Beta': 'realtime=v1' // Required Beta header
        }
      });
      // --- End WebSocket Instance Creation ---


      // --- WebSocket Event Handlers ---
      openaiWs.on('open', () => {
        console.log('Successfully connected to OpenAI WebSocket.');
        // TODO: Verify the exact structure for the initial configuration message from OpenAI docs.
        // const initialConfig = { /* ... placeholder ... */ };
        // openaiWs.send(JSON.stringify(initialConfig));
        console.log('OpenAI connection open. Processing buffered audio...');
        isConnectingToOpenAI = false; // Reset flag
        connectRetryCount = 0; // Reset retry count on success

        // Send any buffered audio chunks
        while (audioBufferQueue.length > 0) {
        const bufferedAudio = audioBufferQueue.shift();
        if (openaiWs.readyState === WebSocket.OPEN) {
          openaiWs.send(bufferedAudio);
          // console.log(`Sent buffered audio chunk, size: ${bufferedAudio.length} bytes`); // Optional: Log buffered send
        } else {
          console.warn('OpenAI connection closed before sending buffered audio.');
          break; // Stop processing queue if connection closes
          }
        }
        console.log('Finished processing buffered audio.');

        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: 'status', text: 'AI Interviewer connected.' }));
        }
      });

      openaiWs.on('message', (openaiMessage) => {
      // Handle messages FROM OpenAI
      try {
        if (openaiMessage instanceof Buffer) {
          // Assume binary data is AI audio response
          // console.log(`Received AI audio chunk from OpenAI, size: ${openaiMessage.length} bytes`);
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(openaiMessage);
          }
        } else {
          // Handle non-binary messages from OpenAI
          const data = JSON.parse(openaiMessage.toString());
          console.log('Received JSON from OpenAI:', data);

          // TODO: Refine transcript accumulation based on actual API message structure
          // Assuming transcript fragments might come in messages like { type: 'transcript', text: '...' }
          if (data.type === 'transcript' && data.text) {
            sessionTranscript += data.text + " "; // Append transcript fragment
          }

          // Forward relevant events/transcripts to the client if needed
          if (clientWs.readyState === WebSocket.OPEN) {
             clientWs.send(JSON.stringify({ type: 'ai_event', payload: data }));
          }
        }
      } catch (error) {
        console.error('Error processing message from OpenAI:', error);
        if (clientWs.readyState === WebSocket.OPEN) {
           clientWs.send(JSON.stringify({ type: 'error', message: 'Error processing AI response' }));
        }
      } // Close catch block
    }); // Close openaiWs.on('message', ...) handler

      openaiWs.on('error', (error) => {
        console.error(`OpenAI WebSocket error (Retry ${connectRetryCount}/${MAX_CONNECT_RETRIES}): ${error.message}`, error); // Log full error
        openaiWs = null; // Ensure connection is marked as null
        isConnectingToOpenAI = false; // Allow new attempts

        if (connectRetryCount < MAX_CONNECT_RETRIES) {
          connectRetryCount++;
          console.log(`Scheduling retry ${connectRetryCount} in ${CONNECT_RETRY_DELAY}ms...`);
          connectRetryTimeout = setTimeout(attemptConnection, CONNECT_RETRY_DELAY);
        } else {
          console.error('Max connection retries reached. Giving up.');
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'error', text: `Failed to connect to AI Interviewer after ${MAX_CONNECT_RETRIES} retries: ${error.message}` }));
          }
          sessionStartTime = null; // Reset timer on final failure
        }
      });

      openaiWs.on('close', (code, reason) => {
        const reasonString = reason instanceof Buffer ? reason.toString() : reason; // Ensure reason is a string
        console.log(`OpenAI WebSocket closed: Code=${code}, Reason='${reasonString}'`);
        const sessionEndTime = Date.now(); // Record end time

        // Only calculate feedback if connection was previously open and closed normally (code 1000)
        // We check openaiWs was not null *before* this handler, implying it was open at some point.
        // The 'error' handler sets openaiWs to null *before* 'close' might be called on error.
        const wasConnected = openaiWs !== null; // Check if it was connected before this handler ran
        openaiWs = null; // Mark as closed *now*
        isConnectingToOpenAI = false; // Allow new attempts

        if (wasConnected && code === 1000 && sessionTranscript && sessionStartTime) { // Closed normally by server or client stop
           const feedback = calculateFeedback(sessionTranscript.trim(), sessionStartTime, sessionEndTime);
           if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'feedback', payload: feedback }));
              console.log('Sent feedback to client.');
           }
        } else if (code !== 1000 && connectRetryCount < MAX_CONNECT_RETRIES) {
          // Abnormal close (e.g., network error, server restart) - attempt retry
          connectRetryCount++;
          console.log(`Abnormal close (Code: ${code}). Scheduling retry ${connectRetryCount} in ${CONNECT_RETRY_DELAY}ms...`);
          connectRetryTimeout = setTimeout(attemptConnection, CONNECT_RETRY_DELAY);
        } else if (clientWs.readyState === WebSocket.OPEN) {
           // Final failure (abnormal close after retries) or normal close without feedback conditions met
           const message = code === 1000 ? 'AI Interviewer disconnected.' : `AI connection closed unexpectedly (Code: ${code}). Max retries reached.`;
           clientWs.send(JSON.stringify({ type: 'status', text: message }));
        }

        sessionStartTime = null; // Reset timer on any close
      });
      // --- End WebSocket Event Handlers ---

    }; // --- End attemptConnection Function ---

    // Start the first connection attempt
    attemptConnection();

  }; // --- End connectToOpenAI Function ---


  // Handle messages FROM the client
  clientWs.on('message', async (message) => { // Make handler async for DB fetch
    try {
      // Check if the message is binary data (Buffer) - User Audio
      if (message instanceof Buffer) {
        // console.log(`Received audio chunk from client, size: ${message.length} bytes`); // Can be noisy
        if (openaiWs && openaiWs.readyState === WebSocket.OPEN) {
          // Forward user audio chunk to OpenAI
          openaiWs.send(message);
        } else if (isConnectingToOpenAI) {
          // If connecting, buffer the audio
          audioBufferQueue.push(message);
          // console.log(`Buffered audio chunk, size: ${message.length} bytes. Queue size: ${audioBufferQueue.length}`); // Optional: Log buffering
        } else {
          // If not connected and not currently connecting, log a warning
          console.warn('Received client audio, but OpenAI connection is not open and not connecting.');
        }
      } else {
        // Handle non-binary messages from client (likely JSON control messages)
        let command;
        try {
          command = JSON.parse(message.toString());
          console.log('Received command from client:', command);

          if (command.type === 'start_interview') {
            // Fetch the actual system prompt summary from DB based on user context
            // TODO: Get actual userId from authentication middleware
            const userId = 1; // Placeholder
            let systemPromptForUser = "You are VocaHire Coach, a helpful AI interviewer. Ask one question at a time."; // Default prompt
            try {
              console.log(`Fetching context summary for user ${userId}...`);
              // TODO: Adjust table/column names as needed ('summary_text', 'user_contexts')
              const contextQuery = 'SELECT summary_text FROM user_contexts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1';
              const contextResult = await pool.query(contextQuery, [userId]);
              console.log(`Context query result for user ${userId}:`, contextResult.rows);
              if (contextResult.rows.length > 0 && contextResult.rows[0].summary_text) {
                const basePrompt = "You are VocaHire Coach, a helpful AI interviewer. Ask one question at a time.";
                systemPromptForUser = `${basePrompt}\n\nCandidate Context:\n${contextResult.rows[0].summary_text}`;
                console.log(`Using personalized prompt for user ${userId}`);
              } else {
                 console.log(`No context summary found for user ${userId}, using default prompt.`);
              }
            } catch (dbError) {
               console.error(`Error fetching context summary for user ${userId}:`, dbError);
               // Proceed with default prompt on error
            }

            if (!openaiWs) {
              connectToOpenAI(systemPromptForUser);
            } else {
              console.log('OpenAI connection already established or pending.');
            }
          } else if (command.type === 'stop_interview') {
             if (openaiWs && openaiWs.readyState === WebSocket.OPEN) {
               console.log('Client requested stop_interview. Closing OpenAI connection...');
               openaiWs.close(1000, "Client requested stop"); // Close normally
               // Feedback calculation happens in openaiWs.on('close')
             } else {
                console.log('Client requested stop_interview, but OpenAI connection was not open.');
             }
          } else {
             // Echo unknown commands for now
             clientWs.send(JSON.stringify({ type: 'echo', payload: command }));
          }

        } catch (e) {
          // Handle plain text messages if needed, or ignore
          console.log('Received non-JSON text from client:', message.toString());
          clientWs.send(`Echo: ${message.toString()}`);
        }
      } // This brace closes the 'else' for non-binary messages
    } catch (error) { // This is the outer try-catch
      console.error('Failed to process client message:', error);
      clientWs.send(JSON.stringify({ type: 'error', message: 'Failed to process your message' }));
    }
  });

  clientWs.on('close', (code, reason) => {
    const reasonString = reason instanceof Buffer ? reason.toString() : reason; // Ensure reason is a string
    console.log(`Client disconnected from ${clientIp}. Code=${code}, Reason='${reasonString}'`);
    // Close the corresponding OpenAI connection if it's open
    if (openaiWs) {
      console.log('Closing OpenAI connection due to client disconnect.');
      openaiWs.close(1006, "Client disconnected abruptly"); // Close abnormally
      openaiWs = null;
    }
  });

  clientWs.on('error', (error) => {
    console.error(`Client WebSocket error from ${clientIp}: ${error.message}`, error); // Log full error
    // Close the corresponding OpenAI connection if it exists
     if (openaiWs) {
      console.log('Closing OpenAI connection due to client error.');
      openaiWs.close(1011, "Client WebSocket error"); // Close abnormally
      openaiWs = null;
    }
  });

  // Send a welcome message to the client
  clientWs.send(JSON.stringify({ type: 'welcome', message: 'Connected to VocaHire Coach WebSocket server!' }));
});

// --- REST API Endpoints ---

// Endpoint to receive resume/JD context
app.post('/api/context', async (req, res) => {
  // TODO: Add authentication middleware here to get userId
  const userId = 1; // Placeholder for authenticated user ID
  const { resumeText, jobDescriptionText } = req.body;

  if (!resumeText || !jobDescriptionText) {
    return res.status(400).json({ error: 'Both resumeText and jobDescriptionText are required.' });
  }

  try {
    // TODO: Define actual table schema (e.g., user_contexts(id SERIAL PRIMARY KEY, user_id INT, resume_text TEXT, jd_text TEXT, summary_text TEXT, created_at TIMESTAMPTZ))
    const query = `
      INSERT INTO user_contexts (user_id, resume_text, jd_text, created_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        resume_text = EXCLUDED.resume_text,
        jd_text = EXCLUDED.jd_text,
        summary_text = NULL, -- Reset summary when context changes
        created_at = NOW()
      RETURNING *;
    `;
    // Note: ON CONFLICT assumes user_id is a unique key/primary key. Adjust if needed.
    const values = [userId, resumeText, jobDescriptionText];
    const result = await pool.query(query, values);

    const savedContext = result.rows[0];
    console.log(`Context saved/updated for user ${userId}, ID: ${savedContext.id}`); // Assuming an 'id' column

    // Trigger asynchronous NLP processing (Simulated with setTimeout for MVP)
    // TODO: Replace setTimeout with a proper job queue system (e.g., BullMQ)
    setTimeout(async () => {
      try {
        const summary = await generateContextSummary(resumeText, jobDescriptionText);
        if (summary) {
          // TODO: Ensure 'summary_text' column exists in the user_contexts table
          const updateQuery = `
            UPDATE user_contexts
            SET summary_text = $1
            WHERE id = $2;
          `;
          await pool.query(updateQuery, [summary, savedContext.id]);
          console.log(`NLP summary generated and saved for context ID: ${savedContext.id}`);
        } else {
          console.error(`Failed to generate NLP summary for context ID: ${savedContext.id}`);
        }
      } catch (nlpError) {
        console.error(`Error during async NLP processing for context ID ${savedContext.id}:`, nlpError);
      }
    }, 0); // Execute immediately after current event loop cycle

    res.status(200).json({ message: 'Context received, processing summary asynchronously.', data: savedContext });
  } catch (err) {
    // console.error('Error in /api/context endpoint:', err); // Original enhanced logging
    console.error('Error saving context to database:', err.message, err.stack, err); // Log more details from the DB error
    res.status(500).json({ error: 'Failed to save context.', details: err.message }); // Optionally include details in response for debugging
  }
});


// Basic HTTP route for health check or info
app.get('/', (req, res) => {
  res.send('VocaHire Coach Backend Server is running.');
});

server.listen(PORT, () => {
  console.log(`Backend server listening on port ${PORT}`);
  console.log(`WebSocket server is running on ws://localhost:${PORT}`);
});

console.log('WebSocket server setup complete.');
