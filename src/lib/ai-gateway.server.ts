/**
 * Lovable AI Gateway provider helper (server-only).
 * Do not import this file from client code.
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { wrapLanguageModel, type LanguageModel } from "ai";

/**
 * Gemini thinking models require a `thoughtSignature` on every functionCall
 * part that is replayed in history. Signatures are lost whenever the message
 * history was produced by another model/provider, by a retried step, or by a
 * client that dropped provider metadata. Google documents the dummy value
 * "skip_thought_signature_validator" for exactly this case; it tells the
 * validator to skip the check for that call.
 * See https://aistudio.google.com/docs/thought-signatures
 */
const SKIP_THOUGHT_SIGNATURE = "skip_thought_signature_validator";

export function withGeminiThoughtSignatures(model: LanguageModel): LanguageModel {
  return wrapLanguageModel({
    model: model as never,
    middleware: {
      specificationVersion: "v3",
      transformParams: async ({ params }: { params: any }) => {
        const prompt = (params as { prompt: Array<{ role: string; content: unknown }> }).prompt.map((msg) => {
          if (msg.role !== "assistant" || !Array.isArray(msg.content)) return msg;
          return {
            ...msg,
            content: (msg.content as Array<Record<string, any>>).map((part) => {
              if (part?.type !== "tool-call") return part;
              const google = part.providerOptions?.google ?? {};
              if (google.thoughtSignature) return part;
              return {
                ...part,
                providerOptions: {
                  ...part.providerOptions,
                  google: { ...google, thoughtSignature: SKIP_THOUGHT_SIGNATURE },
                },
              };
            }),
          };
        });
        return { ...params, prompt } as never;
      },
    } as never,
  }) as LanguageModel;
}

export function createLovableAiGatewayProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "lovable",
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "openagent" },
  });
}

export function createGoogleProvider(apiKey: string) {
  return createGoogleGenerativeAI({ apiKey });
}

/**
 * OpenRouter — OpenAI-compatible. Free tier available with `:free` suffixed
 * models. See https://openrouter.ai/models?q=free
 */
export function createOpenRouterProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": "https://openagentic.lovable.app",
      "X-Title": "OpenAgent",
    },
  });
}
