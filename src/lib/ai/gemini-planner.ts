import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  ALLOWED_ACTIONS,
  parseAndValidateAiJson,
  type AiPlannerOutput,
} from "@/lib/ai/plan-schema";
import { deterministicFallbackPlan } from "@/lib/ai/deterministic-fallback";
import type { AiSource } from "@/types/opspilot";

const SYSTEM_PROMPT = `You are the OpsPilot Intent & Workflow Planner for an enterprise INR payment operations platform.
Translate the user's natural-language instruction into ONE of three JSON outcomes:
1. "planned": A valid sequence of allowlisted actions from:
   - fetch_transactions (params: date_range ["today"|"this_week"|"this_month"|"all"], status ["success"|"failed"|"pending"], payment_method ["upi"|"card"|"netbanking"|"wallet"], min_amount, max_amount)
   - filter_transactions (params: status, payment_method, min_amount, max_amount, failure_reason, eligible_only, unusual_only)
   - analyze_failure_reasons (params: top_n)
   - calculate_failure_percentage (params: {})
   - calculate_transaction_statistics (params: group_by ["status"|"payment_method"|"day"])
   - generate_report (params: format ["summary"|"detailed"|"csv"], title)
   - retry_eligible_transactions (params: max_retries [default 25, max 50 transactions per batch]) -> MUST set requires_approval=true
   - verify_transaction_status (params: check_type ["count_match"|"retry_state"|"report_integrity"])
   - export_report (params: format ["csv"])
2. "clarification_needed": When the instruction is ambiguous or lacks essential scope (e.g., "check payments", "fix it"). Ask a concise clarification_question.
3. "unsupported": When the instruction asks for unsupported operations (deleting users, dropping tables, raw SQL, sending emails, real bank transfers, unrelated chat). Explain why in unsupported_reason.

Rules:
- Never output code or SQL.
- Use ONLY the 9 allowlisted action names.
- Always include verify_transaction_status at the end of state-changing or report/filter workflows.
- When generating a payment report (such as a monthly report), include calculate_transaction_statistics, generate_report, export_report (format: "csv"), and verify_transaction_status (check_type: "report_integrity").
- When retrying failed transactions, include fetch_transactions -> filter_transactions(eligible_only: true) -> retry_eligible_transactions(max_retries: 25) -> verify_transaction_status(check_type: "retry_state") and set requires_approval: true.`;

const PLANNER_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    status: {
      type: Type.STRING,
      enum: ["planned", "clarification_needed", "unsupported"],
    },
    intent: { type: Type.STRING },
    requires_approval: { type: Type.BOOLEAN },
    explanation: { type: Type.STRING },
    clarification_question: { type: Type.STRING },
    missing_parameters: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    unsupported_reason: { type: Type.STRING },
    supported_actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    parameters: {
      type: Type.OBJECT,
      properties: {
        date_range: { type: Type.STRING },
        status: { type: Type.STRING },
        payment_method: { type: Type.STRING },
        min_amount: { type: Type.NUMBER },
        max_amount: { type: Type.NUMBER },
        eligible_only: { type: Type.BOOLEAN },
        unusual_only: { type: Type.BOOLEAN },
        format: { type: Type.STRING },
      },
    },
    actions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            enum: [...ALLOWED_ACTIONS],
          },
          description: { type: Type.STRING },
          parameters: {
            type: Type.OBJECT,
            properties: {
              date_range: { type: Type.STRING },
              status: { type: Type.STRING },
              payment_method: { type: Type.STRING },
              min_amount: { type: Type.NUMBER },
              max_amount: { type: Type.NUMBER },
              failure_reason: { type: Type.STRING },
              eligible_only: { type: Type.BOOLEAN },
              unusual_only: { type: Type.BOOLEAN },
              top_n: { type: Type.NUMBER },
              group_by: { type: Type.STRING },
              format: { type: Type.STRING },
              title: { type: Type.STRING },
              max_retries: { type: Type.NUMBER },
              check_type: { type: Type.STRING },
            },
          },
        },
        required: ["action", "parameters"],
      },
    },
  },
  required: ["status", "intent", "explanation"],
};

export interface PlanGenerationResult {
  plan: AiPlannerOutput;
  aiSource: AiSource;
  modelUsed?: string;
  fallbackReason?: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function sanitizeAiError(message: string): string {
  return message
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]");
}

function isValidGeminiKey(apiKey: string | undefined): apiKey is string {
  if (!apiKey) return false;
  const trimmed = apiKey.trim();
  return Boolean(trimmed) && !trimmed.includes("your-gemini-api-key");
}

export async function generateWorkflowPlan(
  instruction: string
): Promise<PlanGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidGeminiKey(apiKey)) {
    return {
      plan: deterministicFallbackPlan(instruction),
      aiSource: "deterministic_fallback",
      fallbackReason: "GEMINI_API_KEY is not configured.",
    };
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const candidateModels = Array.from(
    new Set([
      configuredModel,
      DEFAULT_GEMINI_MODEL,
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
      "gemini-3.7-flash",
    ])
  );

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  let lastErrorMessage = "Gemini API call failed";

  for (const model of candidateModels) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: instruction,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            responseMimeType: "application/json",
            responseSchema: PLANNER_RESPONSE_SCHEMA,
            temperature: 0.1,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini request timed out")), 15000)
        ),
      ]);

      const rawText = response.text ?? "";
      const validated = parseAndValidateAiJson(rawText);
      if (!validated.ok || !validated.data) {
        return {
          plan: deterministicFallbackPlan(instruction),
          aiSource: "deterministic_fallback",
          fallbackReason: `Gemini output failed schema validation (${validated.error ?? "unknown error"})`,
        };
      }

      return {
        plan: validated.data,
        aiSource: "gemini",
        modelUsed: model,
      };
    } catch (err) {
      const msg =
        err instanceof Error ? sanitizeAiError(err.message) : "Gemini API call failed";
      lastErrorMessage = `Gemini API error: ${msg}`;
      // Retry next candidate model on 404/NOT_FOUND, 503/UNAVAILABLE, 429/RESOURCE_EXHAUSTED, or timeout
      const isTransientOrModelError =
        msg.includes("404") ||
        msg.includes("NOT_FOUND") ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("timed out");
      if (!isTransientOrModelError) {
        break;
      }
    }
  }

  return {
    plan: deterministicFallbackPlan(instruction),
    aiSource: "deterministic_fallback",
    fallbackReason: lastErrorMessage,
  };
}
