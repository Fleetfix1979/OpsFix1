import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";
import router from "./routes";
import opsFixActivityRouter from "./routes/opsfixActivity";
import botEmployeesRouter from "./routes/botEmployees";
import { selectClerkMiddleware, sharedRequestHost } from "./middlewares/sharedClerk";
import { paneSessionAuth } from "./middlewares/paneSession";
import { logger } from "./lib/logger";
import { WebhookHandlers } from "./lib/webhookHandlers";
import platformEmailRouter, { platformEmailWebhook } from "./routes/platformEmail";

const app: Express = express();
const hubHandoffJson = express.json({ limit: "8kb" });

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// Mount the Clerk proxy before body parsers (it streams raw bytes).
const legacyClerkProxy = clerkProxyMiddleware();
app.use(CLERK_PROXY_PATH, (req, res, next) => {
  if (sharedRequestHost(req)) {
    res.sendStatus(404);
    return;
  }
  legacyClerkProxy(req, res, next);
});
app.post("/api/platform-email/webhook", express.raw({ type: "application/json", limit: "256kb" }), platformEmailWebhook);

// Stripe webhook must receive the raw body for signature verification, so it is
// registered BEFORE express.json(). It is intentionally outside the /api auth
// router (Stripe is not an authenticated user).
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) {
      res.status(400).json({ error: "Missing stripe-signature" });
      return;
    }
    try {
      const sig = Array.isArray(signature) ? signature[0]! : signature;
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      // Reconcile the affected organization's access from the freshly synced data.
      try {
        const event = JSON.parse((req.body as Buffer).toString("utf8"));
        const customer = event?.data?.object?.customer;
        if (typeof customer === "string" && customer) {
          const { reconcileByCustomer } = await import("./lib/billing");
          await reconcileByCustomer(customer);
        }
      } catch (reconcileErr) {
        req.log?.warn({ err: reconcileErr }, "Webhook reconcile failed");
      }
      res.status(200).json({ received: true });
    } catch (err) {
      req.log?.error({ err }, "Stripe webhook processing failed");
      res.status(400).json({ error: "Webhook processing error" });
    }
  },
);

app.use(cors({ credentials: true, origin: true }));
// This single bot endpoint authenticates its own bearer, not a Clerk session.
app.use("/api", opsFixActivityRouter);
// Body parser errors can include the raw request body. Keep handoff parse
// failures out of the generic error logger, even when the JSON is malformed.
app.post("/api/hub-handoff/redeem", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  hubHandoffJson(req, res, (err?: unknown) => {
    if (err) res.status(400).json({ error: "Handoff rejected" });
    else next();
  });
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Hub #65 cascade endpoints authenticate their own bot bearer, not a
// Clerk session — mount after the JSON parser, before pane/Clerk auth.
app.use("/api", botEmployeesRouter);

// Resolve any Hub pane session before Clerk runs: tenancy treats it as the
// authoritative identity whenever it is present (Clerk's cookie cannot
// survive in the cross-site Hub pane; the pane cookie can).
app.use(paneSessionAuth);

// Resolve the publishable key from the incoming request host so the same
// server can serve multiple Clerk custom domains. Falls back to
// CLERK_PUBLISHABLE_KEY when the host doesn't map to a custom domain.
app.use(
  selectClerkMiddleware(clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  }))),
);

app.use("/api/platform-email", platformEmailRouter);
app.use("/api", router);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const isZodError =
    typeof err === "object" &&
    err !== null &&
    (err as { name?: string }).name === "ZodError";
  if (isZodError) {
    res.status(400).json({
      error: "Validation failed",
      issues: (err as { issues?: unknown }).issues,
    });
    return;
  }
  req.log?.error({ err }, "Unhandled request error");
  res.status(500).json({ error: "Internal server error" });
});

export default app;
