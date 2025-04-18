export function getMediaDevices(): MediaDevices;
export function getCompatibilityIssues(): string[];
export function getMicrophonePermissionStatus(): Promise<"granted" | "denied" | "prompt" | "unknown">;
