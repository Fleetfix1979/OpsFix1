import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetEmailTemplatesResponse,
  PreviewEmailTemplateBody,
  PreviewEmailTemplateParams,
  PreviewEmailTemplateResponse,
  ResetEmailTemplateParams,
  ResetEmailTemplateBody,
  ResetEmailTemplateResponse,
  UpdateEmailTemplateBody,
  UpdateEmailTemplateParams,
  UpdateEmailTemplateResponse,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import {
  EmailTemplateValidationError,
  EmailOnboardingTemplateConflictError,
  listEmailTemplates,
  previewEmailTemplate,
  resetEmailTemplate,
  upsertEmailTemplate,
} from "../lib/emailOnboardingTemplateStore";
import type { Step } from "../lib/emailOnboardingTemplates";

const router: IRouter = Router();

function ownerOnly(req: Request, res: Response): boolean {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can manage email templates" });
    return false;
  }
  return true;
}

function validationError(res: Response, error: unknown): void {
  res.status(400).json({
    error: error instanceof Error ? error.message : "Invalid email template",
  });
}

function legacyConflictCurrent(
  current: EmailOnboardingTemplateConflictError["current"],
) {
  return {
    step: current.step,
    subject: current.subject,
    body: current.body,
    isCustomized: current.isCustom,
    previewHtml: previewEmailTemplate(current.step, current).html,
    revision: current.revision,
  };
}

router.get("/team/email-templates", async (req, res): Promise<void> => {
  if (!ownerOnly(req, res)) return;
  const ctx = getOrg(req);
  const templates = await listEmailTemplates(ctx.organizationId);
  res.json(GetEmailTemplatesResponse.parse({ templates }));
});

router.put("/team/email-templates/:step", async (req, res): Promise<void> => {
  if (!ownerOnly(req, res)) return;
  const params = UpdateEmailTemplateParams.safeParse(req.params);
  if (!params.success) {
    validationError(res, "Invalid email template step");
    return;
  }
  if (req.body && typeof req.body === "object" &&
      Object.keys(req.body).some(key => !["subject", "body", "expectedRevision"].includes(key))) {
    validationError(res, "Unexpected template fields");
    return;
  }
  const body = UpdateEmailTemplateBody.safeParse(req.body);
  if (!body.success || !Number.isInteger(body.data.expectedRevision)) {
    validationError(res, body.success ? "Invalid revision" : body.error);
    return;
  }
  try {
    const ctx = getOrg(req);
    const template = await upsertEmailTemplate(
      ctx.organizationId,
      params.data.step as Step,
      { subject: body.data.subject, body: body.data.body },
      body.data.expectedRevision,
      { userId: ctx.userId, name: ctx.name.trim() || ctx.email },
    );
    res.json(UpdateEmailTemplateResponse.parse(template));
  } catch (error) {
    if (error instanceof EmailOnboardingTemplateConflictError) {
      res.status(409).json({
        error: error.message,
        current: legacyConflictCurrent(error.current),
      });
      return;
    }
    if (error instanceof EmailTemplateValidationError) {
      validationError(res, error);
      return;
    }
    throw error;
  }
});

router.delete(
  "/team/email-templates/:step",
  async (req, res): Promise<void> => {
    if (!ownerOnly(req, res)) return;
    const params = ResetEmailTemplateParams.safeParse(req.params);
    if (!params.success) {
      validationError(res, "Invalid email template step");
      return;
    }
    const ctx = getOrg(req);
    const body = ResetEmailTemplateBody.strict().safeParse(req.body);
    if (!body.success || !Number.isInteger(body.data.expectedRevision)) {
      validationError(res, body.success ? "Invalid revision" : body.error);
      return;
    }
    try {
      const template = await resetEmailTemplate(
        ctx.organizationId,
        params.data.step as Step,
        body.data.expectedRevision,
        { userId: ctx.userId, name: ctx.name.trim() || ctx.email },
      );
      res.json(ResetEmailTemplateResponse.parse(template));
    } catch (error) {
      if (error instanceof EmailOnboardingTemplateConflictError) {
        res.status(409).json({
          error: error.message,
          current: legacyConflictCurrent(error.current),
        });
        return;
      }
      throw error;
    }
  },
);

router.post(
  "/team/email-templates/:step/preview",
  async (req, res): Promise<void> => {
    if (!ownerOnly(req, res)) return;
    const params = PreviewEmailTemplateParams.safeParse(req.params);
    if (!params.success) {
      validationError(res, "Invalid email template step");
      return;
    }
    const body = PreviewEmailTemplateBody.strict().safeParse(req.body);
    if (!body.success) {
      validationError(res, body.error);
      return;
    }
    try {
      const result = previewEmailTemplate(params.data.step as Step, body.data);
      res.json(PreviewEmailTemplateResponse.parse(result));
    } catch (error) {
      if (error instanceof EmailTemplateValidationError) {
        validationError(res, error);
        return;
      }
      throw error;
    }
  },
);

export default router;