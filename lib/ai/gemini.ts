import type { AiProvider, ExtractionResult, Intent } from "./types";
import { SYSTEM_PROMPT, userPrompt } from "./prompts";
import { ruleExtract } from "./rules";

// Google Gemini provider (free tier). Falls back to the rule-based extractor on
// any error (missing key, quota, network), so the app never breaks.
export class GeminiProvider implements AiProvider {
  name = "gemini";
  private apiKey = process.env.GEMINI_API_KEY;
  private model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";

  async extract(text: string, priorIntent: Intent): Promise<ExtractionResult> {
    if (!this.apiKey) return ruleExtract(text, priorIntent);
    try {
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(this.apiKey);
      const model = genAI.getGenerativeModel({
        model: this.model,
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      });
      const res = await model.generateContent(userPrompt(text, priorIntent));
      const raw = res.response.text();
      const parsed = JSON.parse(raw);
      return {
        intent: (parsed.intent as Intent) ?? "unknown",
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
        fields: parsed.fields ?? {},
        summary: parsed.summary ?? "",
        model: `gemini:${this.model}`,
      };
    } catch (err) {
      console.warn("[ai] Gemini failed, using rules:", (err as Error).message);
      const fallback = ruleExtract(text, priorIntent);
      return { ...fallback, model: "rules(gemini-fallback)" };
    }
  }
}
