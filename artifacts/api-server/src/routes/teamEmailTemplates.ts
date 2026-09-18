import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetEmailTemplatesResponse,
  PreviewEmailTemplateBody,
  PreviewEmailTemplateParams,
  PreviewEmailTemplateResponse,
  ResetEmailTemplateParams,
  ResetEmailTemplateResponse,
  UpdateEmailTemplateBody,
  UpdateEmailTemplateParams,
  UpdateEmailTemplateResponse,
} from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import {
  EmailTemplateValidationError,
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
  const body = UpdateEmailTemplateBody.strict().safeParse(req.body);
  if (!body.success) {
    validationError(res, body.error);
    return;
  }
  try {
    const ctx = getOrg(req);
    const template = await upsertEmailTemplate(
      ctx.organizationId,
      params.data.step as Step,
      body.data,
    );
    res.json(UpdateEmailTemplateResponse.parse(template));
  } catch (error) {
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
    const template = await resetEmailTemplate(
      ctx.organizationId,
      params.data.step as Step,
    );
    res.json(ResetEmailTemplateResponse.parse(template));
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
