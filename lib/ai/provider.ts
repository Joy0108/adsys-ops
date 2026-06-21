import type { AiProvider } from "./types";
import { RulesProvider } from "./rules";
import { GeminiProvider } from "./gemini";
import { ClaudeProvider } from "./claude";

// Single switch point. Default "rules" (offline). Set AI_PROVIDER=gemini|claude.
export function getProvider(): AiProvider {
  switch ((process.env.AI_PROVIDER ?? "rules").toLowerCase()) {
    case "gemini":
      return new GeminiProvider();
    case "claude":
      return new ClaudeProvider();
    default:
      return new RulesProvider();
  }
}

export function autoCommitThreshold(): number {
  const v = Number(process.env.AI_AUTOCOMMIT_THRESHOLD);
  return Number.isFinite(v) ? v : 0.8;
}
