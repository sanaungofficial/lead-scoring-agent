export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export class RetryError extends Error {
  readonly attempts: number;

  constructor(message: string, attempts: number, cause: unknown) {
    super(message, { cause });
    this.name = "RetryError";
    this.attempts = attempts;
  }
}

export type RetryOptions = {
  attempts: number;
  baseDelayMs: number;
  timeoutMs: number;
  sleep?: (ms: number) => Promise<void>;
  shouldRetry?: (error: unknown) => boolean;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof HttpError) {
    return error.status === 408 || error.status === 429 || error.status >= 500;
  }
  if (error instanceof Error && error.name === "ScoreParseError") return true;
  if (isAbortError(error)) return true;
  if (error instanceof TypeError) return true;
  if (error instanceof SyntaxError) return true;
  return false;
}

export async function withRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  if (options.attempts < 1) {
    throw new RetryError("attempts must be at least 1", 0, undefined);
  }
  const sleep = options.sleep ?? defaultSleep;
  const shouldRetry = options.shouldRetry ?? isRetryableError;
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const value = await operation(controller.signal);
      clearTimeout(timer);
      return value;
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      const more = attempt < options.attempts && shouldRetry(error);
      if (!more) break;
      await sleep(options.baseDelayMs * 2 ** (attempt - 1));
    }
  }

  const message = lastError instanceof Error ? lastError.message : "Operation failed";
  throw new RetryError(message, options.attempts, lastError);
}

export function httpFailureMessage(service: string, status: number): string {
  if (status === 401 || status === 403) {
    return `${service} request was rejected with HTTP ${status}. Check the API key.`;
  }
  if (status === 429) {
    return `${service} request was rate limited (HTTP 429).`;
  }
  return `${service} request failed with HTTP ${status}.`;
}
