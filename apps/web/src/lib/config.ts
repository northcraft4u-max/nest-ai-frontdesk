import fs from "node:fs";
import path from "node:path";
import type { NicheConfig } from "../../../../packages/shared-types/src/niche-config";

export function loadWorkshopConfig(): NicheConfig {
  const configPath = path.join(process.cwd(), "configs", "workshop-desk.json");
  const raw = fs.readFileSync(configPath, "utf8").replace(/^\uFEFF/, "");
  return JSON.parse(raw) as NicheConfig;
}