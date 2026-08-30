import { Router, type IRouter } from "express";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

router.get("/me", async (req, res) => {
  const ctx = getOrg(req);
  res.json({
    user: {
      id: ctx.userId,
      email: ctx.email,
      name: ctx.name,
    },
    organization: {
      id: ctx.organization.id,
      name: ctx.organization.name,
      domain: ctx.organization.domain ?? null,
      accessStatus: ctx.organization.accessStatus,
      onboardingStatus: ctx.organization.onboardingStatus,
      trialEndsAt: ctx.organization.trialEndsAt
        ? ctx.organization.trialEndsAt.toISOString()
        : null,
    },
    role: ctx.role,
    groupKey: ctx.groupKey,
  });
});

export default router;
