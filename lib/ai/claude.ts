import type { AiProvider, ExtractionResult, Intent } from "./types";
import { SYSTEM_PROMPT, userPrompt } from "./prompts";
import { ruleExtract } from "./rules";

// Anthropic Claude provider (paid; best quality). Wired so switching from Gemini
// is a one-line env change (AI_PROVIDER=claude). Falls back to rules on error.
// Requires: npm i @anthropic-ai/sdk  and ANTHROPIC_API_KEY.
export class ClaudeProvider implements AiProvider {
  name = "claude";
  private apiKey = process.env.ANTHROPIC_API_KEY;
  private model = process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8";

  async extract(text: string, priorIntent: Intent): Promise<ExtractionResult> {
    if (!this.apiKey) return ruleExtract(text, priorIntent);
    try {
      // Lazy import so the SDK is optional until you adopt Claude.
      // webpackIgnore keeps the bundler from trying to resolve it when absent.
      const pkg = "@anthropic-ai/sdk";
      const Anthropic = (await import(/* webpackIgnore: true */ pkg)).default;
      const client = new Anthropic({ apiKey: this.apiKey });
      const msg = await client.messages.create({
        model: this.model,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt(text, priorIntent) + "\n\nReturn JSON only." }],
      });
      const raw = msg.content.map((c: any) => (c.type === "text" ? c.text : "")).join("");
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      return {
        intent: (parsed.intent as Intent) ?? "unknown",
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.8,
        fields: parsed.fields ?? {},
        summary: parsed.summary ?? "",
        model: `claude:${this.model}`,
      };
    } catch (err) {
      console.warn("[ai] Claude failed, using rules:", (err as Error).message);
      return { ...ruleExtract(text, priorIntent), model: "rules(claude-fallback)" };
    }
  }
}
