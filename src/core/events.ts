import { ErrorHandler } from "./errors.js";

export interface Signal<T> {
  subscribe(callback: (event: T) => void): (event: T) => void;
  unsubscribe(callback: (event: T) => void): void;
}

export class EventManager {
  private readonly subscriptions = new Map<object, Map<object, () => void>>();

  constructor(private readonly errors: ErrorHandler) {}

  subscribe<T>(
    signal: Signal<T>,
    callback: (event: T) => void | Promise<void>,
    feature: string,
  ): () => void {
    let callbacks = this.subscriptions.get(signal);
    if (!callbacks) {
      callbacks = new Map();
      this.subscriptions.set(signal, callbacks);
    }
    const existing = callbacks.get(callback);
    if (existing) return existing;
    const wrapped = (event: T): void => {
      const result = this.errors.run(feature, "event", () => callback(event));
      if (result)
        void result.catch((error: unknown) =>
          this.errors.report(feature, "event", error),
        );
    };
    const handle = signal.subscribe(wrapped);
    const remove = (): void => {
      if (!callbacks.has(callback)) return;
      signal.unsubscribe(handle);
      callbacks.delete(callback);
      if (callbacks.size === 0) this.subscriptions.delete(signal);
    };
    callbacks.set(callback, remove);
    return remove;
  }

  clear(): void {
    for (const callbacks of [...this.subscriptions.values()]) {
      for (const remove of [...callbacks.values()]) remove();
    }
  }
}
