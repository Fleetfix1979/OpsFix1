import {
  Router,
  type IRouter,
  type Request,
  type Response,
} from "express";
import {
  PreviewEmailOnboardingTemplateBody,
  PreviewEmailOnboardingTemplateParams,
  SaveEmailOnboardingTemplateBody,
  SaveEmailOnboardingTemplateParams,
  GetEmailOnboardingTemplatesResponse,
  SaveEmailOnboardingTemplateResponse,
  ResetEmailOnboardingTemplateResponse,
  PreviewEmailOnboardingTemplateResponse,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import {
  getEmailOnboardingTemplates,
  resetEmailOnboardingTemplate,
  saveEmailOnboardingTemplate,
} from "../lib/emailOnboardingTemplateStore";
import {
  renderEmailContent,
  validateEmailTemplate,
  type Step,
} from "../lib/emailOnboardingTemplates";

const router: IRouter = Router();
const PREVIEW_RECIPIENT = "new.teammate@example.com";
const PREVIEW_TOKEN = "preview-only-not-a-real-token";

type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { status: number; payload: Record<string, unknown> } };

function requireOwner(req: Request, res: Response) {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage email onboarding templates" });
    return null;
  }
  return ctx;
}

function parseTemplateBody(
  body: unknown,
  schema:
    | typeof SaveEmailOnboardingTemplateBody
    | typeof PreviewEmailOnboardingTemplateBody,
): ParseResult<{ subject: string; body: string }> {
  const parsed = schema.strict().safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        status: 400,
        payload: { error: "Validation failed", issues: parsed.error.issues },
      },
    };
  }
  try {
    return { ok: true, value: validateEmailTemplate(parsed.data) };
  } catch (error) {
    return {
      ok: false,
      error: {
        status: 400,
        payload: {
          error:
            error instanceof Error
              ? error.message
              : "The email template is invalid",
        },
      },
    };
  }
}

function parseStep(
  params: unknown,
  schema:
    | typeof SaveEmailOnboardingTemplateParams
    | typeof PreviewEmailOnboardingTemplateParams,
): ParseResult<Step> {
  const parsed = schema.safeParse(params);
  return parsed.success
    ? { ok: true, value: parsed.data.step as Step }
    : {
        ok: false,
        error: {
          status: 400,
          payload: { error: "Invalid email onboarding template step" },
        },
      };
}

router.get("/team/email-onboarding/templates", async (req, res): Promise<void> => {
  const ctx = requireOwner(req, res);
  if (!ctx) return;
  res.json(GetEmailOnboardingTemplatesResponse.parse({ templates: await getEmailOnboardingTemplates(ctx.organizationId) }));
});

router.put("/team/email-onboarding/templates/:step", async (req, res): Promise<void> => {
  const ctx = requireOwner(req, res);
  if (!ctx) return;
  const step = parseStep(req.params, SaveEmailOnboardingTemplateParams);
  if (!step.ok) {
    res.status(step.error.status).json(step.error.payload);
    return;
  }
  const body = parseTemplateBody(req.body, SaveEmailOnboardingTemplateBody);
  if (!body.ok) {
    res.status(body.error.status).json(body.error.payload);
    return;
  }
  res.json(
    SaveEmailOnboardingTemplateResponse.parse(await saveEmailOnboardingTemplate(
      ctx.organizationId,
      step.value,
      body.value,
    )),
  );
});

router.delete("/team/email-onboarding/templates/:step", async (req, res): Promise<void> => {
  const ctx = requireOwner(req, res);
  if (!ctx) return;
  const step = parseStep(req.params, SaveEmailOnboardingTemplateParams);
  if (!step.ok) {
    res.status(step.error.status).json(step.error.payload);
    return;
  }
  res.json(ResetEmailOnboardingTemplateResponse.parse(await resetEmailOnboardingTemplate(ctx.organizationId, step.value)));
});

router.post(
  "/team/email-onboarding/templates/:step/preview",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    const step = parseStep(req.params, PreviewEmailOnboardingTemplateParams);
    if (!step.ok) {
      res.status(step.error.status).json(step.error.payload);
      return;
    }
    const body = parseTemplateBody(req.body, PreviewEmailOnboardingTemplateBody);
    if (!body.ok) {
      res.status(body.error.status).json(body.error.payload);
      return;
    }
    // Keep this endpoint entirely synthetic: preview never reads recipients or
    // sends a provider message.
    res.json(
      PreviewEmailOnboardingTemplateResponse.parse(renderEmailContent(
        step.value,
        PREVIEW_RECIPIENT,
        PREVIEW_TOKEN,
        body.value,
      )),
    );
  },
);

export default router;