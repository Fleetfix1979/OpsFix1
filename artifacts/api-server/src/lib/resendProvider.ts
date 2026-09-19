import { ReplitConnectors } from "@replit/connectors-sdk";

export class ResendHttpError extends Error {
  readonly status: number;

  constructor(
    status: number,
    message: string,
  ) {
    super(message);
    this.status = status;
    this.name = "ResendHttpError";
  }
}

export type ResendProvider = {
  send(input: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    scheduledAt?: string;
    idempotencyKey: string;
  }): Promise<{ id: string }>;
  get(id: string): Promise<Record<string, unknown>>;
  cancel(id: string): Promise<void>;
  createWebhook?(endpoint: string): Promise<{ id: string; signingSecret: string }>;
};

let providerOverride: ResendProvider | null = null;

/** Test seam: production always uses the managed Replit connector. */
export function setResendProviderForTests(provider: ResendProvider | null): void {
  providerOverride = provider;
}

async function request(
  path: string,
  init: { method: string; body?: Record<string, unknown>; idempotencyKey?: string },
): Promise<Record<string, unknown>> {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("resend", path, {
    method: init.method,
    headers: {
      "Content-Type": "application/json",
      ...(init.idempotencyKey
        ? { "Idempotency-Key": init.idempotencyKey }
        : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    // The HTTP status remains useful for classifying an empty error response.
  }
  if (!response.ok) {
    throw new ResendHttpError(
      response.status,
      `Resend ${init.method} ${path} failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }
  return body;
}

const defaultProvider: ResendProvider = {
  async createWebhook(endpoint) {
    const body = await request("/webhooks", {
      method: "POST",
      body: { endpoint, events: ["email.sent", "email.delivered", "email.bounced", "email.complained", "email.failed"] },
    });
    if (typeof body.id !== "string" || typeof body.signing_secret !== "string") {
      throw new Error("Resend webhook setup did not supply a signing secret; activation is blocked");
    }
    return { id: body.id, signingSecret: body.signing_secret };
  },
  async send(input) {
    const body = await request("/emails", {
      method: "POST",
      idempotencyKey: input.idempotencyKey,
      body: {
        from: input.from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.scheduledAt ? { scheduled_at: input.scheduledAt } : {}),
      },
    });
    if (typeof body.id !== "string") {
      throw new Error("Resend accepted the request without an email id");
    }
    return { id: body.id };
  },
  async get(id) {
    return request(`/emails/${encodeURIComponent(id)}`, { method: "GET" });
  },
  async cancel(id) {
    await request(`/emails/${encodeURIComponent(id)}/cancel`, { method: "POST" });
  },
};

export function resendProvider(): ResendProvider {
  return providerOverride ?? defaultProvider;
}

export function isMockResendProvider(): boolean {
  return process.env.NODE_ENV === "test" && providerOverride !== null;
}

export type ProviderFailureClass = "retryable" | "ambiguous" | "definite";

export function classifyProviderFailure(
  error: unknown,
): ProviderFailureClass {
  if (error instanceof ResendHttpError) {
    if (error.status === 408 || error.status === 425 || error.status === 429) {
      return "retryable";
    }
    if (error.status >= 500) return "retryable";
    return "definite";
  }
  return "ambiguous";
}

export function providerErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function providerStatus(body: Record<string, unknown>): string {
  const status = String(body.last_event ?? body.status ?? "").toLowerCase();
  if (["sent", "delivered"].includes(status)) return "sent";
  if (["failed", "bounced", "complained"].includes(status)) return "failed";
  if (["canceled", "cancelled"].includes(status)) return "cancelled";
  if (["scheduled", "queued"].includes(status)) return "scheduled";
  return status || "scheduled";
}