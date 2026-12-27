import { ErrorHandler } from "./errors.js";

export interface Feature {
  id: string;
  dependencies?: readonly string[];
  enabledByDefault?: boolean;
  initialize(): void;
  dispose?(): void;
}

export type FeatureState = "disabled" | "active" | "failed";

export class FeatureRegistry {
  private readonly features = new Map<string, Feature>();
  private readonly states = new Map<string, FeatureState>();
  private readonly order: string[] = [];
  private started = false;

  constructor(private readonly errors: ErrorHandler) {}

  register(feature: Feature): void {
    if (
      !/^[a-z][a-z0-9_]*$/.test(feature.id) ||
      this.started ||
      this.features.has(feature.id)
    )
      throw new Error(`Cannot register ${feature.id}`);
    this.features.set(feature.id, feature);
  }

  initialize(enabled: (id: string, fallback: boolean) => boolean): void {
    if (this.started) return;
    this.started = true;
    const visiting = new Set<string>();
    const visit = (id: string): FeatureState => {
      const known = this.states.get(id);
      if (known) return known;
      const feature = this.features.get(id);
      if (!feature) return "failed";
      if (visiting.has(id)) throw new Error(`Dependency cycle at ${id}`);
      visiting.add(id);
      try {
        if (!enabled(id, feature.enabledByDefault ?? true)) {
          this.states.set(id, "disabled");
          return "disabled";
        }
        for (const dependency of feature.dependencies ?? []) {
          if (visit(dependency) !== "active")
            throw new Error(`Dependency unavailable: ${dependency}`);
        }
        feature.initialize();
        this.order.push(id);
        this.states.set(id, "active");
        return "active";
      } catch (error) {
        this.errors.report(id, "initialize", error);
        this.states.set(id, "failed");
        return "failed";
      } finally {
        visiting.delete(id);
      }
    };
    for (const id of this.features.keys()) visit(id);
  }

  list(): { id: string; enabledByDefault: boolean }[] {
    return Array.from(this.features.values(), (feature) => ({
      id: feature.id,
      enabledByDefault: feature.enabledByDefault ?? true,
    }));
  }

  state(id: string): FeatureState | undefined {
    return this.states.get(id);
  }

  stop(): void {
    for (const id of this.order.reverse()) {
      this.errors.run(id, "dispose", () => this.features.get(id)?.dispose?.());
    }
    this.order.length = 0;
    this.states.clear();
    this.started = false;
  }
}
