import { Router, type IRouter } from "express";
import healthRouter from "./health";
import hubHandoffRouter from "./hubHandoff";
import dashboardRouter from "./dashboard";
import companyRouter from "./company";
import memosRouter from "./memos";
import playbooksRouter from "./playbooks";
import rolesRouter from "./roles";
import valuesRouter from "./values";
import goalsRouter from "./goals";
import meetingsRouter from "./meetings";
import projectsRouter from "./projects";
import tasksRouter from "./tasks";
import knowledgeRouter from "./knowledge";
import assistantRouter from "./assistant";
import feedbackRouter from "./feedback";
import teamRouter from "./team";
import meRouter from "./me";
import onboardingRouter from "./onboarding";
import billingRouter from "./billing";
import storageRouter, { storagePublicRouter } from "./storage";
import emailOnboardingRouter from "./emailOnboarding";
import teamEmailTemplatesRouter from "./teamEmailTemplates";
import emailOnboardingTemplatesRouter from "./emailOnboardingTemplates";
import { requireAuthAndOrg } from "../middlewares/tenancy";
import { enforceAccess } from "../middlewares/enforceAccess";

const router: IRouter = Router();

router.use(healthRouter);
router.use(hubHandoffRouter);

// Public object serving (logos, etc.) must be reachable by browser <img> tags
// without auth, so it is mounted before requireAuthAndOrg.
router.use(storagePublicRouter);
router.use(emailOnboardingRouter);

// Everything below requires an authenticated user with a resolved organization.
router.use(requireAuthAndOrg);

// Reachable even when the subscription has lapsed, so the upgrade screen works.
router.use(meRouter);
// Signed-in staff can submit feedback even if onboarding/subscription is gated.
router.use(feedbackRouter);
router.use(billingRouter);

// Gate the rest of the app for trial-expired / unpaid self-serve orgs.
router.use(enforceAccess);

router.use(teamRouter);
router.use(teamEmailTemplatesRouter);
router.use(emailOnboardingTemplatesRouter);
router.use(storageRouter);
router.use(onboardingRouter);
router.use(dashboardRouter);
router.use(companyRouter);
router.use(memosRouter);
router.use(playbooksRouter);
router.use(rolesRouter);
router.use(valuesRouter);
router.use(goalsRouter);
router.use(meetingsRouter);
router.use(projectsRouter);
router.use(tasksRouter);
router.use(knowledgeRouter);
router.use(assistantRouter);

export default router;
