export type Logger = {
  info(fields: Record<string, unknown>, message: string): void;
  warn(fields: Record<string, unknown>, message: string): void;
  error(fields: Record<string, unknown>, message: string): void;
};

export function createLogger(
  sink: (line: string) => void = (line) => {
    process.stderr.write(`${line}\n`);
  },
): Logger {
  const write = (level: string, fields: Record<string, unknown>, message: string) => {
    sink(JSON.stringify({ ts: new Date().toISOString(), level, message, ...fields }));
  };
  return {
    info: (fields, message) => write("info", fields, message),
    warn: (fields, message) => write("warn", fields, message),
    error: (fields, message) => write("error", fields, message),
  };
}

export const silentLogger: Logger = {
  info() {},
  warn() {},
  error() {},
};
