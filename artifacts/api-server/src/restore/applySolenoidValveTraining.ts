import { logger } from "../lib/logger";
import { seedArticleByDomain } from "../lib/knowledgeIngest";


const ORG_DOMAIN = "obryanautorepair.com";

const ARTICLE = {
  title: "How a Solenoid-Operated Valve Works — Training Video",
  source: "Training Video",
  category: "Technical",
  groupKey: "technicians",
  summary:
    "A technician training video showing the working principle and internal components of a solenoid-operated fluid-control valve.",
  body: `![Cutaway training model of a solenoid-operated valve](photos/solenoid-operated-valve-training.png)

This training demonstrates the working principle of a solenoid-operated valve using a cutaway model.

## Training video
[Watch the solenoid-operated valve training video on Facebook](https://www.facebook.com/share/v/19bkkEFv7W/?mibextid=wwXIfr).

## Components shown
- Solenoid coil
- Plunger
- Spring
- Valve seat
- Fluid inlet and outlet
- Fluid-flow path

## Search terms
Solenoid valve, solenoid-operated valve, electrical valve, electromagnetic valve, solenoid coil, plunger, valve spring, valve seat, fluid flow, valve inlet, valve outlet, and valve operation.`,
};

export async function maybeApplySolenoidValveTraining(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const seeded = await seedArticleByDomain(ORG_DOMAIN, ARTICLE);
    if (!seeded) return;
    const orgId = seeded.organizationId;
    if (!seeded.created) return;

    logger.info({ orgId }, "Applied solenoid valve training");
  } catch (err) {
    logger.error({ err }, "maybeApplySolenoidValveTraining failed");
  }
}