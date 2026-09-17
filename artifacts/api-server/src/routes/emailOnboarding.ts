import { Router, type IRouter } from "express";
import { unsubscribeEmailOnboarding } from "../lib/emailOnboarding";

const router: IRouter = Router();

/**
 * Unsubscribe requires an explicit POST confirmation. Invalid tokens use the
 * same stable response as valid tokens so this endpoint cannot disclose a
 * recipient address or enrollment.
 */
router.post("/email-onboarding/unsubscribe", async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token || token.length < 32 || token.length > 256) {
    res.status(400).json({ error: "A valid unsubscribe confirmation token is required" });
    return;
  }
  await unsubscribeEmailOnboarding(token);
  res.json({ success: true });
});

export default router;