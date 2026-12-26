export class ErrorHandler {
  constructor(
    private readonly log: (message: string) => void = (message) =>
      console.error(message),
  ) {}

  report(feature: string, location: string, error: unknown): void {
    const detail =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
    this.log(`[OpenEssentials][${feature}][${location}] ${detail}`);
  }

  run<T>(feature: string, location: string, action: () => T): T | undefined {
    try {
      return action();
    } catch (error) {
      this.report(feature, location, error);
      return undefined;
    }
  }
}
