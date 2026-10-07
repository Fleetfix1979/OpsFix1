import { seedArticleByDomain, type ArticleInput } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";
import { compressionTraining } from "./diagnosticTraining/compression";
import { voltageDropTraining } from "./diagnosticTraining/voltageDrop";
import { coolingPressureTraining } from "./diagnosticTraining/coolingPressure";
import { parasiticDrawTraining } from "./diagnosticTraining/parasiticDraw";
import { injectorReturnTraining } from "./diagnosticTraining/injectorReturn";
import { boostLeakTraining } from "./diagnosticTraining/boostLeak";
import { oilPressureTraining } from "./diagnosticTraining/oilPressure";
import { crankcasePressureTraining } from "./diagnosticTraining/crankcasePressure";
import { exhaustBackpressureTraining } from "./diagnosticTraining/exhaustBackpressure";
import { airBrakeTraining } from "./diagnosticTraining/airBrakes";
import { batteryPerformanceTraining } from "./diagnosticTraining/batteryPerformance";
import { chargingOutputTraining } from "./diagnosticTraining/chargingOutput";
import { starterCurrentTraining } from "./diagnosticTraining/starterCurrent";
import { fuelSupplyTraining } from "./diagnosticTraining/fuelSupply";
import { manifoldVacuumTraining } from "./diagnosticTraining/manifoldVacuum";
import { intakeSmokeTraining } from "./diagnosticTraining/intakeSmoke";
import { coolantCombustionTraining } from "./diagnosticTraining/coolantCombustion";
import { radiatorCapTraining } from "./diagnosticTraining/radiatorCap";
import { thermostatTraining } from "./diagnosticTraining/thermostat";
import { coolingFanTraining } from "./diagnosticTraining/coolingFan";
import { glowPlugTraining } from "./diagnosticTraining/glowPlugs";
import { sensorReferenceTraining } from "./diagnosticTraining/sensorReference";
import { crankCamSignalTraining } from "./diagnosticTraining/crankCamSignals";
import { wheelSpeedTraining } from "./diagnosticTraining/wheelSpeed";
import { dpfPressureTraining } from "./diagnosticTraining/dpfPressure";
import { massAirFlowTraining } from "./diagnosticTraining/massAirFlow";
import { manifoldPressureSensorTraining } from "./diagnosticTraining/manifoldPressureSensor";
import { intakeAirTemperatureTraining } from "./diagnosticTraining/intakeAirTemperature";
import { coolantTemperatureSensorTraining } from "./diagnosticTraining/coolantTemperatureSensor";
import { acceleratorPedalTraining } from "./diagnosticTraining/acceleratorPedal";
import { throttlePositionTraining } from "./diagnosticTraining/throttlePosition";
import { narrowbandOxygenTraining } from "./diagnosticTraining/narrowbandOxygen";
import { widebandAirFuelTraining } from "./diagnosticTraining/widebandAirFuel";
import { gasolineFuelTrimTraining } from "./diagnosticTraining/gasolineFuelTrim";
import { gasolineInjectorElectricalTraining } from "./diagnosticTraining/gasolineInjectorElectrical";
import { ignitionPrimaryTraining } from "./diagnosticTraining/ignitionPrimary";
import { ignitionSecondaryTraining } from "./diagnosticTraining/ignitionSecondary";
import { egrFlowTraining } from "./diagnosticTraining/egrFlow";
import { turboActuatorTraining } from "./diagnosticTraining/turboActuator";
import { exhaustTemperatureTraining } from "./diagnosticTraining/exhaustTemperature";
import { noxSensorTraining } from "./diagnosticTraining/noxSensor";
import { defQualityTraining } from "./diagnosticTraining/defQuality";
import { acPerformanceTraining } from "./diagnosticTraining/acPerformance";
import { cabinBlowerTraining } from "./diagnosticTraining/cabinBlower";
import { trailerLightingTraining } from "./diagnosticTraining/trailerLighting";
import { fuelMechanicalAndSupportTraining } from "./diagnosticTraining/fuelMechanicalAndSupportBatch";

const referenceStatus = `**Training reference, not a vehicle-specific service procedure or a new company pay/operating policy.** These general guides are based on the linked technical references. The exact vehicle/engine service information and the equipment instructions take priority. If specifications, compatible equipment, or safe setup cannot be confirmed, stop and obtain them before testing.`;

function asTrainingArticle(article: { title: string; summary: string; body: string }): ArticleInput {
  return {
    ...article,
    source: "Training Reference",
    category: "Technical",
    groupKey: "technicians",
    body: `# ${article.title}\n\n${referenceStatus}\n\n${article.body}`,
  };
}

export const DIAGNOSTIC_TEST_TRAINING_ARTICLES: ArticleInput[] = [
  compressionTraining,
  voltageDropTraining,
  coolingPressureTraining,
  parasiticDrawTraining,
  injectorReturnTraining,
].map(asTrainingArticle);

export const ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES: ArticleInput[] = [
  boostLeakTraining,
  oilPressureTraining,
  crankcasePressureTraining,
  exhaustBackpressureTraining,
  airBrakeTraining,
].map(asTrainingArticle);

export const ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES: ArticleInput[] = [
  batteryPerformanceTraining,
  chargingOutputTraining,
  starterCurrentTraining,
  fuelSupplyTraining,
  manifoldVacuumTraining,
].map(asTrainingArticle);

export const COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES: ArticleInput[] = [
  intakeSmokeTraining,
  coolantCombustionTraining,
  radiatorCapTraining,
  thermostatTraining,
  coolingFanTraining,
  glowPlugTraining,
  sensorReferenceTraining,
  crankCamSignalTraining,
  wheelSpeedTraining,
  dpfPressureTraining,
].map(asTrainingArticle);

export const ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES: ArticleInput[] = [
  massAirFlowTraining,
  manifoldPressureSensorTraining,
  intakeAirTemperatureTraining,
  coolantTemperatureSensorTraining,
  acceleratorPedalTraining,
  throttlePositionTraining,
  narrowbandOxygenTraining,
  widebandAirFuelTraining,
  gasolineFuelTrimTraining,
  gasolineInjectorElectricalTraining,
  ignitionPrimaryTraining,
  ignitionSecondaryTraining,
  egrFlowTraining,
  turboActuatorTraining,
  exhaustTemperatureTraining,
  noxSensorTraining,
  defQualityTraining,
  acPerformanceTraining,
  cabinBlowerTraining,
  trailerLightingTraining,
].map(asTrainingArticle);

export const FUEL_MECHANICAL_AND_SUPPORT_DIAGNOSTIC_TRAINING_ARTICLES: ArticleInput[] =
  fuelMechanicalAndSupportTraining.map(asTrainingArticle);

// Each reference is inserted once for O'Bryan; later manager edits survive
// startup and repeated publishing without rechunking or content resets.
export async function maybeApplyDiagnosticTestTraining(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    let created = 0;
    for (const article of [
      ...DIAGNOSTIC_TEST_TRAINING_ARTICLES,
      ...ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES,
      ...ELECTRICAL_AND_FUEL_DIAGNOSTIC_TRAINING_ARTICLES,
      ...COOLING_AND_SENSOR_DIAGNOSTIC_TRAINING_ARTICLES,
      ...ENGINE_EMISSIONS_AND_ACCESSORY_DIAGNOSTIC_TRAINING_ARTICLES,
      ...FUEL_MECHANICAL_AND_SUPPORT_DIAGNOSTIC_TRAINING_ARTICLES,
    ]) {
      const seeded = await seedArticleByDomain("obryanautorepair.com", article);
      if (!seeded) return;
      if (seeded.created) created++;
    }
    if (created) {
      logger.info({ created }, "Diagnostic test training references added");
    }
  } catch (err) {
    logger.error({ err }, "Diagnostic test training ingestion failed");
  }
}
