export function formatPaceSecondsPer500m(sec?: number): string {
  if (!sec || sec <= 0 || !Number.isFinite(sec)) return "-";
  const minutes = Math.floor(sec / 60);
  const seconds = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}/500m`;
}

export function formatElapsedCompact(totalSeconds?: number): string {
  if (totalSeconds == null || totalSeconds < 0 || !Number.isFinite(totalSeconds)) return "0:00";
  const sec = Math.floor(totalSeconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = Math.floor(sec % 60)
    .toString()
    .padStart(2, "0");
  if (hours > 0) {
    const mm = minutes.toString().padStart(2, "0");
    return `${hours}:${mm}:${seconds}`;
  }
  return `${minutes}:${seconds}`;
}

export function formatSpeed(speed?: number): string {
  if (!speed || speed <= 0 || !Number.isFinite(speed)) return "-";
  return `${(speed * 3.6).toFixed(1)} km/h`;
}
