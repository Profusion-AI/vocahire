"use client";

import { WebSocketMessage, TranscriptChunk } from "@/types/session";

/**
 * WebSocket connection states
 */
enum ConnectionState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  AUTHENTICATING = "authenticating",
  AUTHENTICATED = "authenticated",
  JOINING_SESSION = "joining_session",
  JOINED_SESSION = "joined_session",
  STREAMING = "streaming",
  ERROR = "error",
}

/**
 * Configuration options for the WebSocket audio service
 */
interface WebSocketAudioOptions {
  serverUrl: string;
  token: string;
  sessionId: string;
  userRole?: string;
  onConnectionStateChange?: (state: ConnectionState) => void;
  onTranscriptReceived?: (transcript: TranscriptChunk) => void;
  onError?: (error: Error) => void;
  reconnectAttempts?: number;
  reconnectInterval?: number;
}

/**
 * Service class for handling WebSocket audio streaming
 */
export class WebSocketAudioService {
  private ws: WebSocket | null = null;
  private options: WebSocketAudioOptions;
  private connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  private reconnectCount = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private isRecording = false;

  constructor(options: WebSocketAudioOptions) {
    this.options = {
      reconnectAttempts: 5,
      reconnectInterval: 3000,
      userRole: 'interviewee',
      ...options,
    };
  }

  /**
   * Initialize the WebSocket connection
   */
  public async connect(): Promise<void> {
    if (this.ws && this.connectionState !== ConnectionState.DISCONNECTED) {
      console.warn('WebSocket is already connected or connecting');
      return;
    }

    this.updateConnectionState(ConnectionState.CONNECTING);
    
    try {
      // Create WebSocket connection
      this.ws = new WebSocket(this.options.serverUrl);
      
      // Set event handlers
      this.ws.onopen = this.handleOpen.bind(this);
      this.ws.onmessage = this.handleMessage.bind(this);
      this.ws.onclose = this.handleClose.bind(this);
      this.ws.onerror = this.handleError.bind(this);
    } catch (error) {
      this.handleConnectionError(error as Error);
    }
  }

  /**
   * Disconnects from the WebSocket server and stops recording
   */
  public disconnect(): void {
    this.stopRecording();
    
    if (this.ws) {
      // Send leave session message if connected
      if (this.connectionState === ConnectionState.JOINED_SESSION || 
          this.connectionState === ConnectionState.STREAMING) {
        try {
          this.sendMessage({
            type: 'leave-session'
          });
        } catch (e) {
          console.warn('Error sending leave session message:', e);
        }
      }
      
      // Close the connection
      this.ws.close();
      this.ws = null;
      this.updateConnectionState(ConnectionState.DISCONNECTED);
    }
    
    // Clear any reconnect timers
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Start recording and streaming audio data
   */
  public async startRecording(): Promise<boolean> {
    if (this.isRecording) {
      console.warn('Already recording');
      return false;
    }
    
    if (this.connectionState !== ConnectionState.JOINED_SESSION) {
      console.error('Cannot start recording: not joined to session');
      return false;
    }
    
    try {
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Configure media recorder
      const options = {
        mimeType: 'audio/webm;codecs=opus'
      };
      
      // Create the MediaRecorder
      this.mediaRecorder = new MediaRecorder(this.stream, options);
      
      // Set up event handlers
      this.mediaRecorder.ondataavailable = this.handleAudioData.bind(this);
      this.mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        this.stopRecording();
        if (this.options.onError) {
          this.options.onError(new Error('MediaRecorder error'));
        }
      };
      
      // Send a stream start message
      this.sendMessage({
        type: 'start-stream'
      });
      
      // Start recording with 100ms chunks
      this.mediaRecorder.start(100);
      this.isRecording = true;
      this.updateConnectionState(ConnectionState.STREAMING);
      
      return true;
    } catch (error) {
      console.error('Error starting recording:', error);
      if (this.options.onError) {
        this.options.onError(error as Error);
      }
      return false;
    }
  }

  /**
   * Stop recording and streaming audio data
   */
  public stopRecording(): void {
    if (!this.isRecording) {
      return;
    }
    
    // Stop media recorder if running
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    
    // Stop all tracks in the stream
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    
    // Send end stream message if connected
    if (this.ws && 
        (this.connectionState === ConnectionState.STREAMING ||
         this.connectionState === ConnectionState.JOINED_SESSION)) {
      this.sendMessage({
        type: 'end-stream'
      });
    }
    
    this.isRecording = false;
    this.mediaRecorder = null;
    
    // Update connection state if still connected
    if (this.connectionState === ConnectionState.STREAMING) {
      this.updateConnectionState(ConnectionState.JOINED_SESSION);
    }
  }

  /**
   * Checks if recording is currently active
   */
  public isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  /**
   * Gets the current connection state
   */
  public getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    console.log('WebSocket connection established');
    this.reconnectCount = 0;
    this.updateConnectionState(ConnectionState.CONNECTED);
    
    // Authenticate immediately after connection
    this.authenticate();
  }

  /**
   * Handle WebSocket messages
   */
  private handleMessage(event: MessageEvent): void {
    try {
      // Handle binary data (for received audio)
      if (event.data instanceof Blob) {
        // Audio processing logic if needed
        return;
      }
      
      // Parse JSON messages
      const message = JSON.parse(event.data) as WebSocketMessage;
      
      // Handle different message types
      switch (message.type) {
        case 'auth':
          if (message.status === 'success') {
            this.updateConnectionState(ConnectionState.AUTHENTICATED);
            this.joinSession();
          } else {
            this.handleConnectionError(new Error('Authentication failed'));
          }
          break;
          
        case 'join-session':
          if (message.status === 'success') {
            this.updateConnectionState(ConnectionState.JOINED_SESSION);
          } else {
            this.handleConnectionError(new Error('Failed to join session'));
          }
          break;
          
        case 'transcript':
          if (this.options.onTranscriptReceived && message.text) {
            const transcript: TranscriptChunk = {
              text: message.text,
              isFinal: message.isFinal || false,
              timestamp: message.timestamp || Date.now()
            };
            this.options.onTranscriptReceived(transcript);
          }
          break;
          
        case 'error':
          this.handleConnectionError(new Error(message.message || 'Unknown WebSocket error'));
          break;
          
        default:
          console.log('Received WebSocket message:', message);
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  }

  /**
   * Handle WebSocket close event
   */
  private handleClose(event: CloseEvent): void {
    console.log(`WebSocket closed with code ${event.code}: ${event.reason}`);
    this.ws = null;
    this.stopRecording();
    
    // Only attempt to reconnect for abnormal closure or if we were authenticated
    const shouldReconnect = (
      event.code !== 1000 && 
      event.code !== 1001 &&
      this.reconnectCount < (this.options.reconnectAttempts || 5) &&
      (this.connectionState === ConnectionState.AUTHENTICATED ||
       this.connectionState === ConnectionState.JOINED_SESSION ||
       this.connectionState === ConnectionState.STREAMING)
    );
    
    if (shouldReconnect) {
      this.reconnectCount++;
      this.updateConnectionState(ConnectionState.CONNECTING);
      
      // Schedule reconnect
      this.reconnectTimer = setTimeout(() => {
        console.log(`Attempting to reconnect (${this.reconnectCount}/${this.options.reconnectAttempts})`);
        this.connect();
      }, this.options.reconnectInterval);
    } else {
      this.updateConnectionState(ConnectionState.DISCONNECTED);
    }
  }

  /**
   * Handle WebSocket errors
   */
  private handleError(event: Event): void {
    console.error('WebSocket error:', event);
    this.updateConnectionState(ConnectionState.ERROR);
    
    if (this.options.onError) {
      this.options.onError(new Error('WebSocket error'));
    }
  }

  /**
   * Handle connection errors
   */
  private handleConnectionError(error: Error): void {
    console.error('Connection error:', error);
    this.updateConnectionState(ConnectionState.ERROR);
    
    if (this.options.onError) {
      this.options.onError(error);
    }
  }

  /**
   * Update the connection state and notify listeners
   */
  private updateConnectionState(state: ConnectionState): void {
    this.connectionState = state;
    
    if (this.options.onConnectionStateChange) {
      this.options.onConnectionStateChange(state);
    }
  }

  /**
   * Send authentication message
   */
  private authenticate(): void {
    if (!this.ws) {
      this.handleConnectionError(new Error('Cannot authenticate: WebSocket not connected'));
      return;
    }
    
    this.updateConnectionState(ConnectionState.AUTHENTICATING);
    
    this.sendMessage({
      type: 'auth',
      token: this.options.token
    });
  }

  /**
   * Join the specified session
   */
  private joinSession(): void {
    if (!this.ws) {
      this.handleConnectionError(new Error('Cannot join session: WebSocket not connected'));
      return;
    }
    
    this.updateConnectionState(ConnectionState.JOINING_SESSION);
    
    this.sendMessage({
      type: 'join-session',
      sessionId: this.options.sessionId,
      userRole: this.options.userRole
    });
  }

  /**
   * Handle audio data from the MediaRecorder
   */
  private handleAudioData(event: BlobEvent): void {
    if (!this.ws || this.connectionState !== ConnectionState.STREAMING) {
      return;
    }
    
    // Send the audio data through the WebSocket
    this.ws.send(event.data);
  }

  /**
   * Send a message to the WebSocket server
   */
  private sendMessage(message: WebSocketMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('Cannot send message: WebSocket not open');
      return;
    }
    
    this.ws.send(JSON.stringify(message));
  }
}

// Export the ConnectionState enum for external use
export { ConnectionState };