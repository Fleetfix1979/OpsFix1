export const OPSFIX_FROM = "OpsFix <noreply@obryanautorepair.com>";

export function simulated(): boolean {
  return process.env.NODE_ENV !== "production";
}