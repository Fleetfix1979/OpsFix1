import { runMigrations } from "stripe-replit-sync";
import app from "./app";
import { startPlatformEmailMaintenance } from "./lib/platformEmailDelivery";
import { logger } from "./lib/logger";
import { getStripeSync } from "./lib/stripeClient";
import { maybeRestoreObryan } from "./restore/restoreObryan";
import { maybeApplyTechStandards } from "./restore/applyTechStandards";
import { maybeApplyAbandonedVehicleDoc } from "./restore/applyAbandonedVehicleDoc";
import { maybeApplyPlaybookVideos } from "./restore/applyPlaybookVideos";
import { maybeApplyRepairOrderStandard } from "./restore/applyRepairOrderStandard";
import { maybeApplyDrugTestStandard } from "./restore/applyDrugTestStandard";
import { maybeApplyMailingAddressStandard } from "./restore/applyMailingAddressStandard";
import { maybeApplyLunchTimeStandard } from "./restore/applyLunchTimeStandard";
import { maybeApplyLaundryStandard } from "./restore/applyLaundryStandard";
import { maybeApplyBottledWaterStandard } from "./restore/applyBottledWaterStandard";
import { maybeApplyPrinterPaperStandard } from "./restore/applyPrinterPaperStandard";
import { maybeApplyRelayTestStandard } from "./restore/applyRelayTestStandard";
import { maybeApplyUberPartsDeliveryStandard } from "./restore/applyUberPartsDeliveryStandard";
import { maybeApplyLocationSelfieStandard } from "./restore/applyLocationSelfieStandard";
import { maybeApplyBaseSystemsChangeStandard } from "./restore/applyBaseSystemsChangeStandard";
import { maybeApplyPrinterPaperSizeStandard } from "./restore/applyPrinterPaperSizeStandard";
import { maybeApplyShopFaq } from "./restore/applyShopFaq";
import { maybeApplySteerAxleJackingStandard } from "./restore/applySteerAxleJackingStandard";
import { maybeApplyTrailerAxleJackingStandard } from "./restore/applyTrailerAxleJackingStandard";
import { maybeApplyDriveAxleJackingStandard } from "./restore/applyDriveAxleJackingStandard";
import { maybeApplyHandbook } from "./restore/applyHandbook";
import { maybeApplyShopLightsStandard } from "./restore/applyShopLightsStandard";
import { maybeApplyShopOpeningStandard } from "./restore/applyShopOpeningStandard";
import { maybeApplyShopClosingStandard } from "./restore/applyShopClosingStandard";
import { maybeApplyUBoltTorqueStandard } from "./restore/applyUBoltTorqueStandard";
import { maybeApplyBoltTorqueChartStandard } from "./restore/applyBoltTorqueChartStandard";
import { maybeApplyFivePartInspectionStandard } from "./restore/applyFivePartInspectionStandard";
import { maybeApplyTrailerDoorLatchStandard } from "./restore/applyTrailerDoorLatchStandard";
import { maybeApplyValvolineDexosNotice } from "./restore/applyValvolineDexosNotice";
import { maybeApplyHeavyDutyDrivelineStandards } from "./restore/applyHeavyDutyDrivelineStandards";
import { maybeApplyAirBrakeLineStandard } from "./restore/applyAirBrakeLineStandard";
import { maybeApplyProvidedMealsStandard } from "./restore/applyProvidedMealsStandard";
import { maybeApplyProDemandAccess } from "./restore/applyProDemandAccess";
import { maybeApplyTrailerAxleMeasurementStandard } from "./restore/applyTrailerAxleMeasurementStandard";
import { maybeApplyCanBusVoltageTraining } from "./restore/applyCanBusVoltageTraining";
import { maybeApplySolenoidValveTraining } from "./restore/applySolenoidValveTraining";
import { maybeApplyTechnicianIncentivePlan } from "./restore/applyTechnicianIncentivePlan";
import { maybeApplyMvrCheckStandard } from "./restore/applyMvrCheckStandard";
import { maybeApplyPoNumberStandard } from "./restore/applyPoNumberStandard";
import { maybeApplyProDemandSupportContact } from "./restore/applyProDemandSupportContact";
import { maybeApplyMitchellAdditionalAccountNumber } from "./restore/applyMitchellAdditionalAccountNumber";
import { maybeApplyJustinOnboarding } from "./restore/applyJustinOnboarding";
import { maybeLinkCompanyAccount } from "./restore/linkCompanyAccount";
import { maybeApplyLegacyCheckInTimingAmendment } from "./restore/applyLegacyCheckInTimingAmendment";
import { maybeApplyUpdatedCheckInOutWorkflows } from "./restore/applyUpdatedCheckInOutWorkflows";
import { maybeApplyNoWrenchWalkInPolicy } from "./restore/applyNoWrenchWalkInPolicy";
import { maybeApplyStellar3200CraneManual } from "./restore/applyStellar3200CraneManual";
import { maybeApplyStellarEcCraneManuals } from "./restore/applyStellarEcCraneManuals";
import { maybeApplyPhoneOutageSupport } from "./restore/applyPhoneOutageSupport";
import { maybeApplyPartsCommissionStandard } from "./restore/applyPartsCommissionStandard";
import { maybeApplyCylinderLeakDownTraining } from "./restore/applyCylinderLeakDownTraining";
import { maybeApplyDiagnosticTestTraining } from "./restore/applyDiagnosticTestTraining";
import { maybeApplySynchronyProcessingStandard } from "./restore/applySynchronyProcessingStandard";
import { maybeApplyCustomerMakeItHappenPolicy } from "./restore/applyCustomerMakeItHappenPolicy";
import { maybeApplyServiceCallDistancePolicy } from "./restore/applyServiceCallDistancePolicy";
import { maybeApplyMissionVisionValues } from "./restore/applyMissionVisionValues";
import { maybeApplyMorningSchedule } from "./restore/applyMorningSchedule";
import { startEmailOnboardingMaintenance } from "./lib/emailOnboarding";
import { startInvitationEmailMaintenance } from "./lib/invitationEmail";

/**
 * Sets up the local `stripe` schema, registers the managed webhook, and
 * backfills existing Stripe data. Non-fatal: if Stripe isn't connected yet the
 * app still serves the trial experience; restart after connecting Stripe.
 */
async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    logger.warn("DATABASE_URL not set; skipping Stripe initialization");
    return;
  }

  try {
    await runMigrations({ databaseUrl });
    logger.info("Stripe schema ready");

    const stripeSync = await getStripeSync();

    const webhookBaseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
    const webhookResult = await stripeSync.findOrCreateManagedWebhook(
      `${webhookBaseUrl}/api/stripe/webhook`,
    );
    logger.info(
      { url: webhookResult?.url ?? "setup complete" },
      "Stripe managed webhook configured",
    );

    stripeSync
      .syncBackfill()
      .then(() => logger.info("Stripe data synced"))
      .catch((err) => logger.error({ err }, "Stripe backfill failed"));
  } catch (err) {
    logger.warn(
      { err },
      "Stripe not initialized (connect the Stripe integration, then restart)",
    );
  }
}

// A single bad background promise (e.g. an SDK's fire-and-forget task
// rejecting) must not take down the whole server and every in-flight request
// with it. Log with full stack so the root cause is visible, and keep serving.
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});
// Uncaught synchronous exceptions leave the process in an undefined state:
// log with full stack, then fail fast so the workflow supervisor restarts us
// cleanly instead of continuing on corrupted state.
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception; shutting down");
  process.exit(1);
});

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

void initStripe();

// Flicker containment (Dec 10, 2026): the startup restore writers are
// seed-if-absent and amendment writers that run against the live database.
// Ungated, they re-create deliberately deleted articles on every boot
// (under new IDs) and can patch live content without any user edit. They
// therefore run ONLY on explicit opt-in; content changes are made
// deliberately through the UI. A fresh environment that needs seeding
// sets RESTORE_WRITERS_ENABLED=true for its first boot.
const restoreWritersEnabled = process.env.RESTORE_WRITERS_ENABLED === "true";
if (restoreWritersEnabled) {
  logger.info(
    "Startup restore writers ENABLED: RESTORE_WRITERS_ENABLED=true; running all seed/amendment writers",
  );
  await maybeRestoreObryan();
  await maybeApplyTechStandards();
  await maybeApplyAbandonedVehicleDoc();
  await maybeApplyPlaybookVideos();
  await maybeApplyRepairOrderStandard();
  await maybeApplyDrugTestStandard();
  await maybeApplyMailingAddressStandard();
  await maybeApplyLunchTimeStandard();
  await maybeApplyLaundryStandard();
  await maybeApplyBottledWaterStandard();
  await maybeApplyPrinterPaperStandard();
  await maybeApplyRelayTestStandard();
  await maybeApplyUberPartsDeliveryStandard();
  await maybeApplyLocationSelfieStandard();
  await maybeApplyBaseSystemsChangeStandard();
  await maybeApplyPrinterPaperSizeStandard();
  await maybeApplyShopFaq();
  await maybeApplySteerAxleJackingStandard();
  await maybeApplyTrailerAxleJackingStandard();
  await maybeApplyDriveAxleJackingStandard();
  await maybeApplyHandbook();
  await maybeApplyShopLightsStandard();
  await maybeApplyShopOpeningStandard();
  await maybeApplyShopClosingStandard();
  await maybeApplyUBoltTorqueStandard();
  await maybeApplyBoltTorqueChartStandard();
  await maybeApplyFivePartInspectionStandard();
  await maybeApplyTrailerDoorLatchStandard();
  await maybeApplyValvolineDexosNotice();
  await maybeApplyHeavyDutyDrivelineStandards();
  await maybeApplyAirBrakeLineStandard();
  await maybeApplyProvidedMealsStandard();
  await maybeApplyProDemandAccess();
  await maybeApplyTrailerAxleMeasurementStandard();
  await maybeApplyCanBusVoltageTraining();
  await maybeApplySolenoidValveTraining();
  await maybeApplyTechnicianIncentivePlan();
  await maybeApplyMvrCheckStandard();
  await maybeApplyPoNumberStandard();
  await maybeApplyProDemandSupportContact();
  await maybeApplyMitchellAdditionalAccountNumber();
  await maybeApplyJustinOnboarding();
  await maybeLinkCompanyAccount();
  await maybeApplyLegacyCheckInTimingAmendment();
  await maybeApplyUpdatedCheckInOutWorkflows();
  await maybeApplyNoWrenchWalkInPolicy();
  await maybeApplyStellar3200CraneManual();
  await maybeApplyStellarEcCraneManuals();
  await maybeApplyPhoneOutageSupport();
  await maybeApplyPartsCommissionStandard();
  await maybeApplyCylinderLeakDownTraining();
  await maybeApplyDiagnosticTestTraining();
  await maybeApplySynchronyProcessingStandard();
  await maybeApplyCustomerMakeItHappenPolicy();
  await maybeApplyServiceCallDistancePolicy();
  await maybeApplyMissionVisionValues();
  await maybeApplyMorningSchedule();
} else {
  logger.warn(
    "Startup restore writers SKIPPED: RESTORE_WRITERS_ENABLED is not \"true\" (default off); no seed/amendment writers ran",
  );
}
// Future messages are scheduled with Resend so autoscale sleep is harmless.
// This timer only retries durable queued work created by a real event; there
// is intentionally no existing-user backfill.
startEmailOnboardingMaintenance();
startInvitationEmailMaintenance();
// No registration or sends at startup; durable maintenance begins on the next tick.
startPlatformEmailMaintenance();

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
