import { performance } from "node:perf_hooks";

/** Per-request accumulated stages, including failed attempts and fallback chains. */
export class AssistantTiming {
  private readonly started = performance.now();
  private readonly durations: Record<string, number> = {};
  private firstTextMs: number | null = null;
  markFirstText() {
    this.firstTextMs ??= Math.round(performance.now() - this.started);
  }

  async measure<T>(stage: string, operation: () => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      return await operation();
    } finally {
      this.add(stage, performance.now() - started);
    }
  }

  measureSync<T>(stage: string, operation: () => T): T {
    const started = performance.now();
    try {
      return operation();
    } finally {
      this.add(stage, performance.now() - started);
    }
  }

  private add(stage: string, duration: number) {
    this.durations[stage] = (this.durations[stage] ?? 0) + duration;
  }

  snapshot() {
    return {
      totalMs: Math.round(performance.now() - this.started),
      firstTextMs: this.firstTextMs,
      stagesMs: Object.fromEntries(Object.entries(this.durations).map(([key, value]) => [key, Math.round(value)])),
    };
  }
}
