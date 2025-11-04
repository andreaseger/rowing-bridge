/**
 * ANT+ Logging System
 * Configurable logging with environment-based log levels and structured output
 */

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface LogContext {
  component?: string;
  operation?: string;
  deviceInfo?: string;
  timestamp?: string;
  [key: string]: unknown;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: LogContext;
  error?: Error;
  timestamp: string;
}

/**
 * Logger class with configurable levels and structured output
 */
export class AntLogger {
  private static instance: AntLogger;
  private logLevel: LogLevel;
  private isDevelopment: boolean;

  private constructor() {
    // Check if we're in development mode (Node.js or browser)
    this.isDevelopment =
      (typeof process !== "undefined" && process.env?.NODE_ENV === "development") ||
      (typeof window !== "undefined" && window.location.hostname === "localhost");

    // Set log level from environment variable, default to ERROR only
    // Handle both Node.js and browser environments
    const envLogLevel = typeof process !== "undefined" && process.env?.LOG_LEVEL;

    // Check for global log level configuration (for browser environments)
    const globalLogLevel = (globalThis as any).__ANT_LOG_LEVEL;

    this.logLevel = this.parseLogLevel(globalLogLevel || envLogLevel || undefined);
  }

  static getInstance(): AntLogger {
    if (!AntLogger.instance) {
      AntLogger.instance = new AntLogger();
    }
    return AntLogger.instance;
  }

  /**
   * Set the log level for the logger instance
   * Useful for configuring log level in browser environments
   */
  static setLogLevel(level: LogLevel | string): void {
    if (AntLogger.instance) {
      if (typeof level === "string") {
        AntLogger.instance.logLevel = AntLogger.instance.parseLogLevel(level);
      } else {
        AntLogger.instance.logLevel = level;
      }
    } else {
      // Set global configuration for when instance is created
      (globalThis as any).__ANT_LOG_LEVEL = level;
    }
  }

  private parseLogLevel(level?: string): LogLevel {
    switch (level) {
      case "ERROR":
        return LogLevel.ERROR;
      case "WARN":
        return LogLevel.WARN;
      case "INFO":
        return LogLevel.INFO;
      case "DEBUG":
        return LogLevel.DEBUG;
      default:
        // Default to ERROR level for production safety
        return LogLevel.ERROR;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.logLevel;
  }

  private formatMessage(entry: LogEntry): string {
    const levelName = LogLevel[entry.level];
    const timestamp = entry.timestamp || new Date().toISOString();
    const contextStr = entry.context ? ` [${JSON.stringify(entry.context)}]` : "";

    let message = `[${timestamp}] 🐜 ${levelName}${contextStr} ${entry.message}`;

    if (entry.error) {
      message += `\nError: ${entry.error.message}`;
      if (this.isDevelopment && entry.error.stack) {
        message += `\nStack: ${entry.error.stack}`;
      }
    }

    return message;
  }

  private log(entry: LogEntry): void {
    if (!this.shouldLog(entry.level)) return;

    // Silence all logging during tests to reduce noise
    const isTestEnvironment =
      (typeof process !== "undefined" &&
        (process.env?.NODE_ENV === "test" || process.env?.BUN_ENV === "test")) ||
      (typeof globalThis !== "undefined" && (globalThis as any).process?.env?.NODE_ENV === "test");

    if (isTestEnvironment) return;

    const formattedMessage = this.formatMessage(entry);

    switch (entry.level) {
      case LogLevel.ERROR:
        console.error(formattedMessage);
        break;
      case LogLevel.WARN:
        console.warn(formattedMessage);
        break;
      case LogLevel.INFO:
        console.info(formattedMessage);
        break;
      case LogLevel.DEBUG:
        console.debug(formattedMessage);
        break;
    }
  }

  error(message: string, context?: LogContext, error?: Error): void {
    this.log({
      level: LogLevel.ERROR,
      message,
      context,
      error,
      timestamp: new Date().toISOString(),
    });
  }

  warn(message: string, context?: LogContext): void {
    this.log({
      level: LogLevel.WARN,
      message,
      context,
      timestamp: new Date().toISOString(),
    });
  }

  info(message: string, context?: LogContext): void {
    this.log({
      level: LogLevel.INFO,
      message,
      context,
      timestamp: new Date().toISOString(),
    });
  }

  debug(message: string, context?: LogContext): void {
    this.log({
      level: LogLevel.DEBUG,
      message,
      context,
      timestamp: new Date().toISOString(),
    });
  }

  // Component-specific loggers for better organization
  createComponentLogger(component: string) {
    return {
      error: (message: string, context?: LogContext, error?: Error) =>
        this.error(message, { ...context, component }, error),
      warn: (message: string, context?: LogContext) =>
        this.warn(message, { ...context, component }),
      info: (message: string, context?: LogContext) =>
        this.info(message, { ...context, component }),
      debug: (message: string, context?: LogContext) =>
        this.debug(message, { ...context, component }),
    };
  }
}

// Export singleton instance
export const logger = AntLogger.getInstance();
