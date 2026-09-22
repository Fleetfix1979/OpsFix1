import { ReplitConnectors } from "@replit/connectors-sdk";

export class GmailHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "GmailHttpError";
  }
}

export type GmailProvider = {
  send(input: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey: string;
  }): Promise<{ id: string }>;
};

let providerOverride: GmailProvider | null = null;

export function setGmailProviderForTests(provider: GmailProvider | null): void {
  providerOverride = provider;
}

function headerSafe(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Email headers cannot contain line breaks");
  }
  return value;
}

function encodedSubject(value: string): string {
  return `=?UTF-8?B?${Buffer.from(headerSafe(value), "utf8").toString("base64")}?=`;
}

function base64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function mimeMessageId(idempotencyKey: string): string {
  const localPart = idempotencyKey.replace(/[^a-zA-Z0-9._-]/g, "-");
  return `<${localPart}@opsfix.solutions>`;
}

function buildRawMessage(input: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}): { raw: string; messageId: string } {
  const boundary = `opsfix-${input.idempotencyKey.replace(/[^a-zA-Z0-9]/g, "")}`;
  const messageId = mimeMessageId(input.idempotencyKey);
  const lines = [
    `From: ${headerSafe(input.from)}`,
    `To: ${headerSafe(input.to)}`,
    `Subject: ${encodedSubject(input.subject)}`,
    `Message-ID: ${messageId}`,
    `X-OpsFix-Idempotency-Key: ${headerSafe(input.idempotencyKey)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(input.text, "utf8").toString("base64"),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(input.html, "utf8").toString("base64"),
    `--${boundary}--`,
    "",
  ];
  return { raw: base64Url(lines.join("\r\n")), messageId };
}

async function request(
  path: string,
  init: { method: string; body?: Record<string, unknown> },
): Promise<Record<string, unknown>> {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("google-mail", path, {
    method: init.method,
    headers: { "Content-Type": "application/json" },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    // HTTP status still classifies empty provider responses.
  }
  if (!response.ok) {
    throw new GmailHttpError(
      response.status,
      `Gmail ${init.method} ${path} failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }
  return body;
}

async function findSentMessage(messageId: string): Promise<string | null> {
  const query = encodeURIComponent(`in:sent rfc822msgid:${messageId}`);
  const body = await request(
    `/gmail/v1/users/me/messages?q=${query}&maxResults=1`,
    { method: "GET" },
  );
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const first = messages[0];
  if (
    first &&
    typeof first === "object" &&
    "id" in first &&
    typeof first.id === "string"
  ) {
    return first.id;
  }
  return null;
}

const defaultProvider: GmailProvider = {
  async send(input) {
    const message = buildRawMessage(input);
    const existingId = await findSentMessage(message.messageId);
    if (existingId) return { id: existingId };

    const body = await request("/gmail/v1/users/me/messages/send", {
      method: "POST",
      body: { raw: message.raw },
    });
    if (typeof body.id !== "string") {
      throw new Error("Gmail accepted the request without a message id");
    }
    return { id: body.id };
  },
};

export function gmailProvider(): GmailProvider {
  return providerOverride ?? defaultProvider;
}

export type GmailFailureClass = "retryable" | "ambiguous" | "definite";

export function classifyGmailFailure(error: unknown): GmailFailureClass {
  if (error instanceof GmailHttpError) {
    if (error.status === 408 || error.status === 425 || error.status === 429) {
      return "retryable";
    }
    if (error.status >= 500) return "retryable";
    return "definite";
  }
  return "ambiguous";
}