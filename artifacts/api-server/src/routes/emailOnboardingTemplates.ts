import { Router, type IRouter, type Request, type Response } from "express";
import {
  PreviewEmailOnboardingTemplateBody,
  PreviewEmailOnboardingTemplateParams,
  SaveEmailOnboardingTemplateBody,
  SaveEmailOnboardingTemplateParams,
  ResetEmailOnboardingTemplateBody,
  GetEmailOnboardingTemplatesResponse,
  SaveEmailOnboardingTemplateResponse,
  ResetEmailOnboardingTemplateResponse,
  PreviewEmailOnboardingTemplateResponse,
  GetEmailOnboardingTemplateRevisionsParams,
  GetEmailOnboardingTemplateRevisionsQueryParams,
  GetEmailOnboardingTemplateRevisionsResponse,
  GetEmailOnboardingTemplateRevisionParams,
  GetEmailOnboardingTemplateRevisionResponse,
  RestoreEmailOnboardingTemplateRevisionParams,
  RestoreEmailOnboardingTemplateRevisionResponse,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import {
  EmailOnboardingTemplateConflictError,
  InvalidEmailOnboardingTemplateRevisionCursorError,
  getEmailOnboardingTemplateRevision,
  getEmailOnboardingTemplates,
  getEmailOnboardingTemplateRevisions,
  resetEmailOnboardingTemplate,
  restoreEmailOnboardingTemplateRevision,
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
    res
      .status(403)
      .json({ error: "Only owners can manage email onboarding templates" });
    return null;
  }
  return ctx;
}

function revisionActor(ctx: ReturnType<typeof getOrg>) {
  return {
    userId: ctx.userId,
    name: ctx.name.trim() || ctx.email,
  };
}

function conflictResponse(
  res: Response,
  error: EmailOnboardingTemplateConflictError,
): void {
  res.status(409).json({ error: error.message, current: error.current });
}

function parseTemplateBody(
  body: unknown,
  schema:
    | typeof SaveEmailOnboardingTemplateBody
    | typeof PreviewEmailOnboardingTemplateBody,
): ParseResult<{ subject: string; body: string; expectedRevision?: number }> {
  const allowedKeys =
    schema === SaveEmailOnboardingTemplateBody
      ? ["subject", "body", "expectedRevision"]
      : ["subject", "body"];
  if (
    body &&
    typeof body === "object" &&
    Object.keys(body).some((key) => !allowedKeys.includes(key))
  ) {
    return {
      ok: false,
      error: { status: 400, payload: { error: "Unexpected template fields" } },
    };
  }
  const parsed = schema.safeParse(body);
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
    return {
      ok: true,
      value: {
        ...validateEmailTemplate({
          subject: parsed.data.subject,
          body: parsed.data.body,
        }),
        ...("expectedRevision" in parsed.data
          ? { expectedRevision: parsed.data.expectedRevision as number }
          : {}),
      },
    };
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

router.get(
  "/team/email-onboarding/templates",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    res.json(
      GetEmailOnboardingTemplatesResponse.parse({
        templates: await getEmailOnboardingTemplates(ctx.organizationId),
      }),
    );
  },
);

router.put(
  "/team/email-onboarding/templates/:step",
  async (req, res): Promise<void> => {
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
    try {
      res.json(
        SaveEmailOnboardingTemplateResponse.parse(
          await saveEmailOnboardingTemplate(
            ctx.organizationId,
            step.value,
            { subject: body.value.subject, body: body.value.body },
            body.value.expectedRevision!,
            revisionActor(ctx),
          ),
        ),
      );
    } catch (error) {
      if (error instanceof EmailOnboardingTemplateConflictError) {
        conflictResponse(res, error);
        return;
      }
      throw error;
    }
  },
);

router.delete(
  "/team/email-onboarding/templates/:step",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    const step = parseStep(req.params, SaveEmailOnboardingTemplateParams);
    if (!step.ok) {
      res.status(step.error.status).json(step.error.payload);
      return;
    }
    const body = ResetEmailOnboardingTemplateBody.strict().safeParse(req.body);
    if (!body.success || !Number.isInteger(body.data.expectedRevision)) {
      res.status(400).json({
        error: "Validation failed",
        ...(!body.success ? { issues: body.error.issues } : {}),
      });
      return;
    }
    try {
      res.json(
        ResetEmailOnboardingTemplateResponse.parse(
          await resetEmailOnboardingTemplate(
            ctx.organizationId,
            step.value,
            body.data.expectedRevision,
            revisionActor(ctx),
          ),
        ),
      );
    } catch (error) {
      if (error instanceof EmailOnboardingTemplateConflictError) {
        conflictResponse(res, error);
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/team/email-onboarding/templates/:step/revisions",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    const params = GetEmailOnboardingTemplateRevisionsParams.safeParse(
      req.params,
    );
    if (!params.success) {
      res.status(400).json({ error: "Invalid email onboarding template step" });
      return;
    }
    const query = GetEmailOnboardingTemplateRevisionsQueryParams.safeParse(
      req.query,
    );
    if (!query.success || !Number.isInteger(query.data.limit)) {
      res.status(400).json({ error: "Invalid revision pagination" });
      return;
    }
    try {
      const page = await getEmailOnboardingTemplateRevisions(
        ctx.organizationId,
        params.data.step as Step,
        query.data,
      );
      res.json(GetEmailOnboardingTemplateRevisionsResponse.parse(page));
    } catch (error) {
      if (error instanceof InvalidEmailOnboardingTemplateRevisionCursorError) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/team/email-onboarding/templates/:step/revisions/:revisionId",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    const params = GetEmailOnboardingTemplateRevisionParams.safeParse(
      req.params,
    );
    if (!params.success || !Number.isInteger(params.data.revisionId)) {
      res.status(400).json({ error: "Invalid template step or revision id" });
      return;
    }
    const revision = await getEmailOnboardingTemplateRevision(
      ctx.organizationId,
      params.data.step as Step,
      params.data.revisionId,
    );
    if (!revision) {
      res
        .status(404)
        .json({ error: "Email onboarding template revision not found" });
      return;
    }
    res.json(GetEmailOnboardingTemplateRevisionResponse.parse(revision));
  },
);

router.post(
  "/team/email-onboarding/templates/:step/revisions/:revisionId/restore",
  async (req, res): Promise<void> => {
    const ctx = requireOwner(req, res);
    if (!ctx) return;
    const params = RestoreEmailOnboardingTemplateRevisionParams.safeParse(
      req.params,
    );
    if (!params.success) {
      res.status(400).json({ error: "Invalid template step or revision id" });
      return;
    }
    const body = ResetEmailOnboardingTemplateBody.strict().safeParse(req.body);
    if (!body.success || !Number.isInteger(body.data.expectedRevision)) {
      res.status(400).json({
        error: "Validation failed",
        ...(!body.success ? { issues: body.error.issues } : {}),
      });
      return;
    }
    try {
      const template = await restoreEmailOnboardingTemplateRevision(
        ctx.organizationId,
        params.data.step as Step,
        params.data.revisionId,
        body.data.expectedRevision,
        revisionActor(ctx),
      );
      if (!template) {
        res
          .status(404)
          .json({ error: "Email onboarding template revision not found" });
        return;
      }
      res.json(RestoreEmailOnboardingTemplateRevisionResponse.parse(template));
    } catch (error) {
      if (error instanceof EmailOnboardingTemplateConflictError) {
        conflictResponse(res, error);
        return;
      }
      throw error;
    }
  },
);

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
    const body = parseTemplateBody(
      req.body,
      PreviewEmailOnboardingTemplateBody,
    );
    if (!body.ok) {
      res.status(body.error.status).json(body.error.payload);
      return;
    }
    res.json(
      PreviewEmailOnboardingTemplateResponse.parse(
        renderEmailContent(
          step.value,
          PREVIEW_RECIPIENT,
          PREVIEW_TOKEN,
          body.value,
        ),
      ),
    );
  },
);

export default router;
