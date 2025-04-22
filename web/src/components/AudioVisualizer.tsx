<<<<<<< HEAD
"use client";

import { useRef, useEffect, useState, useCallback } from 'react';
/**
 * getCompatibleUserMedia: Cross-browser microphone access with fallback.
 * - Uses navigator.mediaDevices.getUserMedia if available.
 * - Falls back to navigator.webkitGetUserMedia or navigator.getUserMedia (Promise-wrapped).
 * - If none are available, rejects with a clear error.
 */
function getCompatibleUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream> {
  if (typeof navigator === "undefined") {
    return Promise.reject(
      new Error("Microphone access is not supported in this browser. Please use a modern browser or enable HTTPS/localhost.")
    );
  }
  if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
    return navigator.mediaDevices.getUserMedia(constraints);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getUserMedia = (navigator as any).webkitGetUserMedia || (navigator as any).getUserMedia;
  if (typeof getUserMedia === "function") {
    // Wrap legacy callback API in a Promise
    return new Promise<MediaStream>((resolve, reject) => {
      getUserMedia.call(
        navigator,
        constraints,
        (stream: MediaStream) => resolve(stream),
        // Remove the unused variable
        () => 
          reject(
            new Error(
              "Microphone access is not supported in this browser. Please use a modern browser or enable HTTPS/localhost."
            )
          )
      );
    });
  }
  return Promise.reject(
    new Error("Microphone access is not supported in this browser. Please use a modern browser or enable HTTPS/localhost.")
  );
}

interface AudioVisualizerProps {
  isActive?: boolean;
  width?: number;
  height?: number;
  barWidth?: number;
  barGap?: number;
  barColor?: string;
  backgroundColor?: string;
  className?: string;
  isRecording?: boolean;
  onAudioData?: (data: Blob) => void;
  recordingInterval?: number; // milliseconds between audio chunks
  showRecordingIndicator?: boolean;
}

export default function AudioVisualizer({
  isActive = true,
  width = 300,
  height = 60,
  barWidth = 4,
  barGap = 2,
  barColor = '#3b82f6', // blue-500
  backgroundColor = '#f3f4f6', // gray-100
  className = '',
  isRecording = false,
  onAudioData,
  recordingInterval = 100, // 100ms chunks
  showRecordingIndicator = true,
}: AudioVisualizerProps) {
  console.log("AudioVisualizer render");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  // Format recording time as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  }, []);

  // Initialize the audio context and analyzer
  // Initialize recording timer
    console.log("useEffect: recording timer");
  useEffect(() => {
    if (isRecording) {
      const startTime = Date.now() - recordingTime * 1000;
      
      // Clear any existing timer
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      
      // Start a new timer that updates every second
      recordingTimerRef.current = setInterval(() => {
        const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
        setRecordingTime(elapsedSeconds);
      }, 1000);
    } else {
      // Clear the timer when not recording
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      
      // Reset recording time if it was previously recording
      if (recordingTime > 0 && !isRecording) {
        setRecordingTime(0);
      }
    }
    
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, [isRecording, recordingTime]);

  // Initialize audio processing
    console.log("useEffect: audio processing");
  useEffect(() => {
    if (!isActive) return;

    const initAudio = async () => {
      try {
        // Use compatibility function for microphone access
        const stream = await getCompatibleUserMedia({ audio: true });
        streamRef.current = stream;

        // Create audio context
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;

        // Create analyzer
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;

        // Connect the microphone stream to the analyzer
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        sourceRef.current = source;

        // Create data array for the analyzer
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        dataArrayRef.current = dataArray;

        setIsReady(true);
      } catch (err: unknown) { // Use unknown instead of any
        console.error("Audio initialization error:", err);
        setError(
          // Type check for error message
          err instanceof Error && err.message
            ? err.message
            : "Microphone access is not supported in this browser. Please use a modern browser or enable HTTPS/localhost."
        );
        setIsReady(false);
      }
    };

    initAudio();

    // Cleanup function
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, [isActive]);

  // Draw the visualization
    console.log("useEffect: draw visualization");
  useEffect(() => {
    if (!isReady || !isActive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const analyser = analyserRef.current;
    const dataArray = dataArrayRef.current;
    if (!analyser || !dataArray) return;

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);

      // Get frequency data
      analyser.getByteFrequencyData(dataArray);

      // Clear the canvas
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Calculate how many bars we can fit
      const totalBars = Math.floor(canvas.width / (barWidth + barGap));
      const step = Math.ceil(dataArray.length / totalBars);

      // Draw each bar
      for (let i = 0; i < totalBars; i++) {
        const index = i * step;
        if (index < dataArray.length) {
          // Get average value for this segment of frequency data
          let sum = 0;
          let count = 0;
          for (let j = 0; j < step && index + j < dataArray.length; j++) {
            sum += dataArray[index + j];
            count++;
          }
          const value = sum / count;

          // Calculate bar height based on audio level (0-255)
          const barHeight = (value / 255) * canvas.height;
          
          // Calculate x position
          const x = i * (barWidth + barGap);

          // Draw the bar as vertical line from the bottom
          ctx.fillStyle = barColor;
          ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        }
      }
    };

    draw();

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isReady, isActive, backgroundColor, barColor, barWidth, barGap]);
  
  // Handle recording functionality
    console.log("useEffect: recording functionality");
  useEffect(() => {
    // Don't try to record if audio isn't ready or active
    if (!isReady || !isActive || !streamRef.current) return;
    
    if (isRecording) {
      const startRecording = async () => {
        try {
          const stream = streamRef.current;
          if (!stream) return;
          
          // Setup media recorder with appropriate MIME type
          const options = { mimeType: 'audio/webm;codecs=opus' };
          
          const mediaRecorder = new MediaRecorder(stream, options);
          mediaRecorderRef.current = mediaRecorder;
          
          // Handle audio data
          mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0 && onAudioData) {
              onAudioData(event.data);
            }
          };
          
          // Start recording with the specified interval
          mediaRecorder.start(recordingInterval);
          
          console.log('Recording started');
        } catch (err: unknown) { // Use unknown instead of any
          console.error('Error starting recording:', err);
          // Type check for error message
          setError(`Recording error: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
      };
      
      startRecording();
    } else {
      // Stop recording if it's active
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current = null;
        console.log('Recording stopped');
      }
    }
    
    // Cleanup
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current = null;
      }
    };
  }, [isRecording, isReady, isActive, onAudioData, recordingInterval]);

  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-md p-3 ${className}`}>
        <p className="text-red-600 text-sm">Microphone error: {error}</p>
        <p className="text-xs text-gray-600 mt-1">
          Please check your browser permissions and ensure your microphone is connected.
        </p>
      </div>
    );
  }

  if (!isReady && isActive) {
    return (
      <div className={`bg-gray-100 rounded-md flex items-center justify-center ${className}`} style={{ width, height }}>
        <div className="animate-pulse text-gray-400">Initializing microphone...</div>
      </div>
    );
  }
  
  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className={`rounded-md ${isRecording ? 'border-2 border-red-500' : ''}`}
      />
      
      {showRecordingIndicator && isRecording && (
        <div className="absolute top-2 right-2 flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs font-medium text-red-600">{formatTime(recordingTime)}</span>
        </div>
      )}
    </div>
  );
}
=======
import React from "react";

export interface AudioVisualizerProps {
  isActive: boolean;
  width: number;
  height: number;
  className?: string;
  isRecording: boolean;
  onAudioData?: (data: number[]) => void;
  backgroundColor?: string;
  barColor?: string;
  showRecordingIndicator?: boolean;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = () => {
  return (
    <div>
      Audio Visualizer Placeholder
    </div>
  );
};

export default AudioVisualizer;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
