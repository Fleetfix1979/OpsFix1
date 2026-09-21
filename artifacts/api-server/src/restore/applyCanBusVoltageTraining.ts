import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

const ARTICLE = {
  title: "CAN Bus Voltage Testing Training Video",
  source: "Training Video",
  category: "Technical",
  groupKey: "technicians",
  summary:
    "A technician training video about CAN bus voltage and network voltage testing.",
  body: `Use this training video as a visual reference when learning about CAN bus voltage testing and diagnosing vehicle communication-network problems.

## Training video
[Watch the CAN bus voltage training video on Facebook](https://www.facebook.com/share/r/14vZKagQ4Cr/?mibextid=wwXIfr).

## Search terms
CAN bus voltage, CAN high voltage, CAN low voltage, CAN-H, CAN-L, vehicle network voltage, communication network, data bus, network diagnosis, and module communication.`,
};

export async function maybeApplyCanBusVoltageTraining(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied CAN bus voltage training");
  } catch (err) {
    logger.error({ err }, "maybeApplyCanBusVoltageTraining failed");
  }
}