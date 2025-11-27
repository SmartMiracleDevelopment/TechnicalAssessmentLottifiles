/**
 * Formats seconds into a human-readable time string (M:SS.s)
 * @param seconds - Time in seconds
 * @returns Formatted time string like "1:23.4"
 */
export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "0:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
}

