import { openai } from "@workspace/integrations-openai-ai-server";
import { ObjectStorageService } from "./objectStorage";

const PROMPT_MODEL = "gpt-5-mini";
const IMAGE_MODEL = "gpt-image-1";

const STYLE_SUFFIX =
  " Clean modern flat vector illustration, soft professional color palette, " +
  "neutral background, crisp shapes, no text, no words, no letters, no logos.";

export interface IllustrationResult {
  objectPath: string;
  description: string;
  prompt: string;
}

const objectStorage = new ObjectStorageService();

async function buildPromptAndCaption(
  question: string,
  answer: string,
): Promise<{ imagePrompt: string; caption: string }> {
  const system =
    "You turn an operations Q&A answer into a single clear, instructional " +
    "illustration brief for an automotive repair shop's internal handbook. " +
    'Return JSON with exactly two string fields: "imagePrompt" and "caption". ' +
    "imagePrompt: a vivid description of ONE simple, professional illustration " +
    "that visually explains the gist of the answer (a scene, an object, or a " +
    "simple step-by-step visual). Do not request any text, words, or labels in " +
    "the image. caption: one concise sentence (max 18 words) describing what " +
    "the picture shows.";
  const user = `Question: ${question}\n\nAnswer: ${answer}\n\nReturn only JSON.`;

  const completion = await openai.chat.completions.create({
    model: PROMPT_MODEL,
    max_completion_tokens: 600,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const raw = completion.choices[0]?.message?.content?.trim() ?? "{}";
  let parsed: { imagePrompt?: unknown; caption?: unknown } = {};
  try {
    parsed = JSON.parse(raw) as { imagePrompt?: unknown; caption?: unknown };
  } catch {
    parsed = {};
  }

  const imagePrompt =
    typeof parsed.imagePrompt === "string" && parsed.imagePrompt.trim()
      ? parsed.imagePrompt.trim()
      : "A clean flat vector illustration representing an automotive repair " +
        "shop process, neutral background.";
  const caption =
    typeof parsed.caption === "string" && parsed.caption.trim()
      ? parsed.caption.trim()
      : "Illustration of the answer.";

  return { imagePrompt, caption };
}

/**
 * Generates an illustrative picture for an assistant answer, stores it in
 * object storage, and returns the durable object path plus a short caption.
 */
export async function generateIllustration(
  question: string,
  answer: string,
): Promise<IllustrationResult> {
  const { imagePrompt, caption } = await buildPromptAndCaption(question, answer);

  const image = await openai.images.generate({
    model: IMAGE_MODEL,
    prompt: `${imagePrompt}${STYLE_SUFFIX}`,
    size: "1024x1024",
    n: 1,
  });

  const b64 = image.data?.[0]?.b64_json;
  if (!b64) {
    throw new Error("Image generation returned no data");
  }
  const buffer = Buffer.from(b64, "base64");

  const uploadUrl = await objectStorage.getObjectEntityUploadURL();
  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: buffer,
  });
  if (!put.ok) {
    throw new Error(`Failed to upload illustration (HTTP ${put.status})`);
  }

  const objectPath = objectStorage.normalizeObjectEntityPath(uploadUrl);
  return { objectPath, description: caption, prompt: imagePrompt };
}
