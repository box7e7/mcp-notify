// src/utils/polling.ts
// Pairing status polling utilities

export interface PollOptions {
  maxAttempts?: number;
  intervalMs?: number;
  onPoll?: (attempt: number) => void;
}

export interface PollResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  attempts: number;
}

/**
 * Poll a function until it returns a truthy result or max attempts reached
 */
export async function poll<T>(
  fn: () => Promise<T | null>,
  isComplete: (result: T | null) => boolean,
  options: PollOptions = {}
): Promise<PollResult<T>> {
  const {
    maxAttempts = 60,
    intervalMs = 2000,
    onPoll,
  } = options;

  let attempts = 0;

  while (attempts < maxAttempts) {
    attempts++;

    if (onPoll) {
      onPoll(attempts);
    }

    try {
      const result = await fn();

      if (isComplete(result)) {
        return {
          success: true,
          data: result || undefined,
          attempts,
        };
      }
    } catch (error: unknown) {
      // Continue polling on error unless it's fatal
      const err = error as { statusCode?: number; message?: string };
      if (err.statusCode === 404 || err.statusCode === 401) {
        return {
          success: false,
          error: err.message || "Polling failed",
          attempts,
        };
      }
    }

    // Wait before next poll
    await sleep(intervalMs);
  }

  return {
    success: false,
    error: "Polling timed out",
    attempts,
  };
}

/**
 * Sleep for a given number of milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
