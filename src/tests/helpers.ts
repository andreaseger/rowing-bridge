import { join } from "node:path";

export async function fileExists(path: string): Promise<boolean> {
  try {
    return await Bun.file(path).exists();
  } catch {
    return false;
  }
}

export function fakeNowSequence(times: number[], fn: () => void): void {
  const realNow = Date.now;
  let i = -1;
  const dateStatic = Date as unknown as { now: () => number };
  dateStatic.now = () => {
    i = Math.min(i + 1, times.length - 1);
    return times[i] as number;
  };
  try {
    fn();
  } finally {
    dateStatic.now = realNow as any;
  }
}

export function appRoot(): string {
  return join(import.meta.dir, "..", "..");
}

export function recording(name: string): string {
  return join(appRoot(), "src", "tests", "recordings", name);
}
