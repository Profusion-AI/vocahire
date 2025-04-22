export function getMediaDevices() {
  if (navigator.mediaDevices) {
    return navigator.mediaDevices;
  }
  throw new Error("Media devices not available");
}

export function getCompatibilityIssues() {
  // This function checks for compatibility issues.
  // For now, we return an empty array if no issues are detected.
  const issues = [];

  // Example check: if the browser does not support mediaDevices.
  if (!navigator.mediaDevices) {
    issues.push("Your browser does not support media devices.");
  }

  // Additional compatibility checks can be added here.

  return issues;
}

export async function getMicrophonePermissionStatus() {
  // Use the Permissions API if available to check microphone status.
  if (navigator.permissions && navigator.permissions.query) {
    try {
      const status = await navigator.permissions.query({ name: "microphone" });
      return status.state; // May return "granted", "denied", or "prompt".
    } catch (error) {
      console.error("Error querying microphone permission:", error);
      return "unknown";
    }
  }
  // Fallback: return unknown if Permissions API is not supported.
  return "unknown";
}
