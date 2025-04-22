/**
 * Audio utilities for WebSocket streaming server
 * Handles audio data processing and buffering
 */

// Default audio buffer size (in bytes)
const DEFAULT_BUFFER_SIZE = 16 * 1024; // 16KB

/**
 * Audio buffer to handle incoming audio chunks
 */
class AudioBuffer {
  constructor(maxSize = DEFAULT_BUFFER_SIZE) {
    this.buffer = Buffer.alloc(0);
    this.maxSize = maxSize;
  }

  /**
   * Add audio chunk to buffer
   * @param {Buffer} chunk - Audio data chunk
   * @returns {Buffer|null} - Complete buffer if max size reached, null otherwise
   */
  addChunk(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    
    if (this.buffer.length >= this.maxSize) {
      const completeBuffer = Buffer.from(this.buffer);
      this.buffer = Buffer.alloc(0);
      return completeBuffer;
    }
    
    return null;
  }

  /**
   * Get current buffer content
   * @returns {Buffer} - Current buffer
   */
  getBuffer() {
    return Buffer.from(this.buffer);
  }

  /**
   * Clear buffer
   */
  clear() {
    this.buffer = Buffer.alloc(0);
  }

  /**
   * Get buffer size
   * @returns {number} - Buffer size in bytes
   */
  size() {
    return this.buffer.length;
  }
}

/**
 * Create an audio buffer for a specific user session
 * @param {string} userId - User ID
 * @param {string} sessionId - Session ID
 * @returns {AudioBuffer} - New audio buffer instance
 */
const createAudioBuffer = (userId, sessionId) => {
  return new AudioBuffer();
};

/**
 * Process audio data chunk
 * @param {Buffer} audioData - Audio data chunk
 * @returns {Buffer} - Processed audio data
 */
const processAudioChunk = (audioData) => {
  // For now, just pass through the audio data
  // In a real implementation, you might want to:
  // - Validate format
  // - Convert formats if needed
  // - Apply filters/effects
  // - Compress/decompress
  return audioData;
};

module.exports = {
  AudioBuffer,
  createAudioBuffer,
  processAudioChunk,
  DEFAULT_BUFFER_SIZE
};