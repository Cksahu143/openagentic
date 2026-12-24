/**
 * Unified free-tier AI provider chain (server-only).
 *
 * Tries providers in order of preference:
 *   1. Every available OpenRouter tool-capable free model
 *   2. User-configured Groq models (only when a key exists)
 *   3. Google Gemini free-tier models (only when a key exists)
 *   4. User-configured Cerebras models (only when a key exists)
 *
 * Each provider has per-model cooldowns so a failing model is
 * skipped on the next request. The chain falls through cleanly.
 *
 * Do not import this file from client code.
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGoogleProvider, createLovableAiGatewayProvider, createOpenRouterProvider, withGeminiThoughtSignatures } from "./ai-gateway.server";
import type { LanguageModel } from "ai";

type LanguageModelV3 = Extract<LanguageModel, { specificationVersion: "v3" }>;

// ── Provider factories ──────────────────────────────────────

export function createGroqProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "groq",
    baseURL: "https://api.groq.com/openai/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

export function createCerebrasProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "cerebras",
    baseURL: "https://api.cerebras.ai/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

/** Mistral's free "La Plateforme" tier — OpenAI-compatible, tool-capable. */
export function createMistralProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "mistral",
    baseURL: "https://api.mistral.ai/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

/** NVIDIA NIM free developer tier — OpenAI-compatible. */
export function createNvidiaProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "nvidia",
    baseURL: "https://integrate.api.nvidia.com/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

/** GitHub Models free tier (uses a GitHub PAT). */
export function createGithubProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "github",
    baseURL: "https://models.github.ai/inference",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

/** Together.ai free endpoints. */
export function createTogetherProvider(apiKey: string) {
  return createOpenAICompatible({
    name: "together",
    baseURL: "https://api.together.xyz/v1",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

export { createGoogleProvider, createOpenRouterProvider };

// ── Model catalogs ───────────────────────────────────────────

/** Groq free-tier models with tool support, ranked by capability. */
export const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];

/** Cerebras free-tier models with tool support. */
export const CEREBRAS_MODELS = [
  "llama-3.3-70b",
  "qwen-3-32b",
  "qwen-3-coder-480b",
  "gpt-oss-120b",
  "qwen-2.5-coder-32b",
  "llama3.1-8b",
];

/** Google Gemini free-tier models. */
/** Models served by the Lovable AI Gateway (chat). Ordered by preference. */
export const LOVABLE_CHAT_MODELS = ["google/gemini-3.7-flash", "openai/gpt-5.5"];

export const GEMINI_MODELS = [
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-3.8-flash",
];

/** Mistral free-tier models with tool support. */
export const MISTRAL_MODELS = [
  "mistral-large-latest",
  "mistral-medium-latest",
  "mistral-small-latest",
  "open-mistral-nemo",
  "codestral-latest",
];

/** NVIDIA NIM free developer-tier models with tool support. */
export const NVIDIA_MODELS = [
  "mistralai/mistral-small-24b-instruct",
];

/** GitHub Models free-tier ids. */
export const GITHUB_MODELS = [
  "openai/gpt-4o-mini",
  "openai/gpt-4.1-mini",
  "meta/Llama-3.3-70B-Instruct",
  "mistral-ai/Mistral-Small-2503",
];

/** Together.ai free endpoints. */
export const TOGETHER_MODELS = [
  "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
  "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-Free",
];

// ── Cooldown tracking ────────────────────────────────────────

const cooldowns = new Map<string, number>();
/** When each model last answered a request; the most recent one is tried first. */
const answeredAt = new Map<string, number>();
const DEFAULT_COOLDOWN_MS = 5 * 60 * 1000;
/** A model that returns 404 or 410 has been retired; don't retry it every turn. */
const RETIRED_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const QUOTA_COOLDOWN_MS = 30 * 60 * 1000;

function isCoolingDown(key: string): boolean {
  return (cooldowns.get(key) ?? 0) > Date.now();
}

function errorText(reason: unknown): string {
  if (reason instanceof Error) {
    const extra = reason as Error & { responseBody?: unknown; data?: unknown; cause?: unknown };
    return [reason.message, extra.responseBody, extra.data, extra.cause]
      .filter(Boolean)
      .map(String)
      .join(" ")
      .toLowerCase();
  }
  return String(reason ?? "").toLowerCase();
}

export function markProviderDown(
  provider: string,
  model: string,
  reason?: unknown,
): void {
  const msg = errorText(reason);
  const quota = msg.includes("402") || msg.includes("credit") || msg.includes("quota") || msg.includes("resource_exhausted");
  const retired = /\b(404|410)\b|end of life|not found|\bgone\b/i.test(msg);
  // Out of credits will not recover in 30 minutes; skip the provider for a day.
  const noCredits = /not enough credits|payment required|\b402\b/i.test(msg);
  const ms = retired || noCredits ? RETIRED_COOLDOWN_MS : quota ? QUOTA_COOLDOWN_MS : DEFAULT_COOLDOWN_MS;
  cooldowns.set(`${provider}:${model}`, Date.now() + ms);
  console.warn(
    `[providers] ${provider}:${model} cooldown ${quota ? "(quota)" : "(error)"}: ${msg.slice(0, 200)}`,
  );
}

/** Forget every cooldown so rotation wraps back around to the first model. */
export function clearCooldowns(): void {
  if (cooldowns.size > 0) {
    console.warn(`[providers] cycling rotation — clearing ${cooldowns.size} cooldown(s)`);
    cooldowns.clear();
  }
}

export function cooldownStatus(): Record<string, number> {
  const out: Record<string, number> = {};
  const now = Date.now();
  for (const [key, until] of cooldowns)
    if (until > now) out[key] = Math.round((until - now) / 1000);
  return out;
}

// ── Key resolution ───────────────────────────────────────────

export interface ResolvedKeys {
  groqKey: string | null;
  geminiKey: string | null;
  openrouterKey: string | null;
  cerebrasKey: string | null;
  mistralKey: string | null;
  nvidiaKey: string | null;
  githubKey: string | null;
  togetherKey: string | null;
}

/** Providers whose keys can come from either the user's row or the env. */
const KEYED_PROVIDERS = [
  "groq",
  "openrouter",
  "cerebras",
  "mistral",
  "nvidia",
  "github",
  "together",
  "google",
] as const;

const ENV_VARS: Record<string, string[]> = {
  groq: ["GROQ_API_KEY"],
  openrouter: ["OPENROUTER_API_KEY"],
  cerebras: ["CEREBRAS_API_KEY"],
  mistral: ["MISTRAL_API_KEY"],
  nvidia: ["NVIDIA_API_KEY", "NVIDIA_NIM_API_KEY"],
  github: ["GITHUB_MODELS_TOKEN", "GITHUB_TOKEN"],
  together: ["TOGETHER_API_KEY"],
  google: ["GOOGLE_GENERATIVE_AI_API_KEY", "GOOGLE_API_KEY"],
};

export async function resolveKeys(
  userId: string | null,
  supabaseAdmin: import("@supabase/supabase-js").SupabaseClient,
): Promise<ResolvedKeys> {
  const found: Record<string, string | null> = {};
  for (const p of KEYED_PROVIDERS) found[p] = null;

  if (userId) {
    const { data: keys } = await supabaseAdmin
      .from("provider_keys")
      .select("provider, api_key")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    for (const k of keys ?? []) {
      if (k.provider in found && !found[k.provider]) found[k.provider] = k.api_key;
    }
  }

  for (const p of KEYED_PROVIDERS) {
    if (found[p]) continue;
    for (const name of ENV_VARS[p] ?? []) {
      const v = process.env[name];
      if (v) {
        found[p] = v;
        break;
      }
    }
  }

  return {
    groqKey: found.groq,
    geminiKey: found.google,
    openrouterKey: found.openrouter,
    cerebrasKey: found.cerebras,
    mistralKey: found.mistral,
    nvidiaKey: found.nvidia,
    githubKey: found.github,
    togetherKey: found.together,
  };
}

// ── Unified resolver ─────────────────────────────────────────

export interface ProviderResult {
  model: LanguageModel;
  label: string;
  provider: string;
  modelId: string;
  markDown: (error: unknown) => void;
}

/**
 * QUOTA BUDGET — OpenRouter's free tier is capped by REQUEST COUNT per day
 * (50/day without purchased credits). Every fallback attempt is a request,
 * so sweeping a 13-model catalog on each failure burned an entire day's
 * budget in one agent turn. The rotation is therefore strictly bounded:
 * at most a handful of models per generation, one pass, no re-sweeps.
 */
const MAX_ATTEMPTS_PER_PROVIDER = 3; // each provider gets its own tries
const MAX_ATTEMPTS_PER_CALL = 8; // total real tries per turn, so it stays inside the time limit
/** Small pause between attempts so a rate-limited provider can recover. */
const ATTEMPT_PAUSE_MS = 350;

function isTransient(error: unknown): boolean {
  const msg = errorText(error);
  return (
    msg.includes("429") ||
    msg.includes("rate") ||
    msg.includes("timeout") ||
    msg.includes("overload") ||
    msg.includes("503") ||
    msg.includes("502") ||
    msg.includes("temporar")
  );
}

/**
 * Errors that will fail identically on every model — bad request bodies,
 * unsupported tool schemas, auth problems. Rotating on these wastes the
 * daily request budget without any chance of succeeding, so we stop at once.
 */
function isFatalForAllModels(error: unknown): boolean {
  const msg = errorText(error);
  if (isTransient(error)) return false;
  return (
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("unauthorized") ||
    msg.includes("invalid api key") ||
    msg.includes("invalid_request") ||
    msg.includes("schema") ||
    msg.includes("context length") ||
    msg.includes("too many tokens")
  );
}

/**
 * Wraps the candidate list into one model that walks a BOUNDED rotation:
 * at most `MAX_ATTEMPTS_PER_CALL` models per generation, single pass,
 * aborting immediately on errors that every model would reject.
 */
/** A provider that does not answer within this time is skipped, not waited on. */
const ATTEMPT_TIMEOUT_MS = 45_000;

function withAttemptTimeout<T>(p: PromiseLike<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`timed out after ${ATTEMPT_TIMEOUT_MS / 1000}s on ${label}`)),
      ATTEMPT_TIMEOUT_MS,
    );
    Promise.resolve(p).then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/** Aborts the request when no data arrives for ATTEMPT_TIMEOUT_MS, so a stalled stream is cut, not waited on. */
function guardStream<T>(stream: ReadableStream<T>, controller: AbortController): ReadableStream<T> {
  const reader = stream.getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (c: ReadableStreamDefaultController<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const err = new Error(`no data for ${ATTEMPT_TIMEOUT_MS / 1000}s; stream cancelled`);
      controller.abort(err);
      c.error(err);
    }, ATTEMPT_TIMEOUT_MS);
  };
  return new ReadableStream<T>({
    start(c) {
      arm(c);
    },
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          clearTimeout(timer);
          c.close();
        } else {
          arm(c);
          c.enqueue(value);
        }
      } catch (e) {
        clearTimeout(timer);
        c.error(e);
      }
    },
    cancel(reason) {
      clearTimeout(timer);
      controller.abort();
      return reader.cancel(reason);
    },
  });
}

function fallbackLanguageModel(candidates: ProviderResult[]): LanguageModel {
  const models = candidates.map((candidate) => ({
    candidate,
    model: candidate.model as LanguageModelV3,
  }));
  const primary = models[0]?.model;
  if (!primary) throw new Error("No language models available");
  // Models that ran out of credits or quota this turn. Every step of a turn calls
  // this function again, so without this they were retried on every step.
  const exhausted = new Set<string>();

  async function attempt<T>(
    run: (model: LanguageModelV3, controller: AbortController) => PromiseLike<T>,
    outer?: AbortSignal,
  ): Promise<T> {
    let lastError: unknown;
    let tried = 0;
    const triedByProvider = new Map<string, number>();
    for (const { candidate, model } of models) {
      if (tried >= MAX_ATTEMPTS_PER_CALL) break;
      if (exhausted.has(candidate.label)) continue;
      const used = triedByProvider.get(candidate.provider) ?? 0;
      if (used >= MAX_ATTEMPTS_PER_PROVIDER) continue;
      triedByProvider.set(candidate.provider, used + 1);
      tried++;
      // One controller per attempt: the chat turn's own cancel, or our timeouts, abort the real request.
      const controller = new AbortController();
      if (outer?.aborted) controller.abort(outer.reason);
      outer?.addEventListener("abort", () => controller.abort(outer.reason), { once: true });
      const firstResponse = setTimeout(
        () => controller.abort(new Error(`timed out after ${ATTEMPT_TIMEOUT_MS / 1000}s on ${candidate.label}`)),
        ATTEMPT_TIMEOUT_MS,
      );
      try {
        console.info(`[providers] trying ${candidate.label}`);
        const out = await run(model, controller);
        clearTimeout(firstResponse);
        answeredAt.set(candidate.label, Date.now());
        console.info(`[providers] answered with ${candidate.label}`);
        return out;
      } catch (error) {
        clearTimeout(firstResponse);
        if (controller.signal.aborted && controller.signal.reason instanceof Error) {
          error = controller.signal.reason;
        }
        lastError = error;
        console.info(`[providers] ${candidate.label} failed: ${errorText(error).slice(0, 160)}`);
        if (isFatalForAllModels(error)) {
          console.error(
            `[providers] fatal request error on ${candidate.label} — not rotating:`,
            errorText(error).slice(0, 300),
          );
          throw error;
        }
        if (/402|payment required|not enough credits|quota|daily free/i.test(errorText(error))) {
          exhausted.add(candidate.label);
        }
        candidate.markDown(error);
        // A key-wide daily cap means every OpenRouter model is unusable —
        // skip straight past them instead of spending more requests.
        const { isDailyFreeCapError } = await import("./openrouter-models.server");
        if (candidate.provider === "openrouter" && isDailyFreeCapError(error)) {
          console.warn("[providers] OpenRouter daily free-request cap reached — skipping to other providers");
          for (const other of models) {
            if (other.candidate.provider === "openrouter") other.candidate.markDown(error);
          }
          const next = models.find((m) => m.candidate.provider !== "openrouter");
          if (!next) throw error;
          try {
            return await run(next.model, new AbortController());
          } catch (e) {
            next.candidate.markDown(e);
            throw e;
          }
        }
        if (tried < MAX_ATTEMPTS_PER_CALL) {
          await new Promise((r) => setTimeout(r, ATTEMPT_PAUSE_MS));
        }
      }
    }
    throw lastError ?? new Error("Every free model failed");
  }

  return {
    specificationVersion: "v3",
    provider: "openagent-free-fallback",
    modelId: candidates.map((item) => item.label).join(" -> "),
    supportedUrls: primary.supportedUrls,
    doGenerate: (options) =>
      attempt((model, controller) => model.doGenerate({ ...options, abortSignal: controller.signal }), options.abortSignal),
    doStream: (options) =>
      attempt(async (model, controller) => {
        const result = await model.doStream({ ...options, abortSignal: controller.signal });
        return { ...result, stream: guardStream(result.stream, controller) };
      }, options.abortSignal),
  } satisfies LanguageModelV3;
}


/**
 * Resolve the best available free model. Tries each provider/model in
 * order, skipping cooled-down ones, until a probe succeeds. Returns the
 * first working model or null if everything is unavailable.
 */
async function buildCandidates(
  keys: ResolvedKeys,
  ignoreCooldowns: boolean,
): Promise<ProviderResult[]> {
  const candidates: ProviderResult[] = [];
  const down = (key: string) => !ignoreCooldowns && isCoolingDown(key);

  // 0. Lovable AI Gateway: zero-config, uses the project's LOVABLE_API_KEY.
  const lovableKey = process.env.LOVABLE_API_KEY ?? null;
  if (lovableKey) {
    const provider = createLovableAiGatewayProvider(lovableKey);
    for (const modelId of LOVABLE_CHAT_MODELS) {
      if (down(`lovable:${modelId}`)) continue;
      candidates.push({ model: provider(modelId), label: `lovable:${modelId}`, provider: "lovable", modelId, markDown: (e) => markProviderDown("lovable", modelId, e) });
    }
  }

  // 1. OpenRouter: include the complete live catalog, not an arbitrary slice.
  if (keys.openrouterKey) {
    const provider = createOpenRouterProvider(keys.openrouterKey);
    const { availableFreeModels, listFreeModels, markModelDown } = await import(
      "./openrouter-models.server"
    );
    const ids = ignoreCooldowns
      ? await listFreeModels(keys.openrouterKey)
      : await availableFreeModels(keys.openrouterKey);
    for (const modelId of ids) {
      if (down(`openrouter:${modelId}`)) continue;
      candidates.push({
        model: provider(modelId),
        label: `openrouter:${modelId}`,
        provider: "openrouter",
        modelId,
        markDown: (error) => {
          markProviderDown("openrouter", modelId, error);
          markModelDown(modelId, error);
        },
      });
    }
  }

  // 2. Groq — never attempted without a configured key.
  if (keys.groqKey) {
    const provider = createGroqProvider(keys.groqKey);
    for (const modelId of GROQ_MODELS) {
      if (down(`groq:${modelId}`)) continue;
      candidates.push({ model: provider(modelId), label: `groq:${modelId}`, provider: "groq", modelId, markDown: (e) => markProviderDown("groq", modelId, e) });
    }
  }

  // 3. Gemini
  if (keys.geminiKey) {
    const provider = createGoogleGenerativeAI({ apiKey: keys.geminiKey });
    for (const modelId of GEMINI_MODELS) {
      if (down(`gemini:${modelId}`)) continue;
      candidates.push({ model: withGeminiThoughtSignatures(provider(modelId)), label: `gemini:${modelId}`, provider: "gemini", modelId, markDown: (e) => markProviderDown("gemini", modelId, e) });
    }
  }

  // 4. Cerebras
  if (keys.cerebrasKey) {
    const provider = createCerebrasProvider(keys.cerebrasKey);
    for (const modelId of CEREBRAS_MODELS) {
      if (down(`cerebras:${modelId}`)) continue;
      candidates.push({ model: provider(modelId), label: `cerebras:${modelId}`, provider: "cerebras", modelId, markDown: (e) => markProviderDown("cerebras", modelId, e) });
    }
  }

  // 5. Additional free tiers — each only when its key exists.
  const extra: Array<[string | null, (k: string) => (id: string) => LanguageModel, string[], string]> = [
    [keys.mistralKey, createMistralProvider, MISTRAL_MODELS, "mistral"],
    [keys.nvidiaKey, createNvidiaProvider, NVIDIA_MODELS, "nvidia"],
    [keys.githubKey, createGithubProvider, GITHUB_MODELS, "github"],
    [keys.togetherKey, createTogetherProvider, TOGETHER_MODELS, "together"],
  ];
  for (const [key, factory, ids, name] of extra) {
    if (!key) continue;
    const provider = factory(key);
    for (const modelId of ids) {
      if (down(`${name}:${modelId}`)) continue;
      candidates.push({
        model: provider(modelId),
        label: `${name}:${modelId}`,
        provider: name,
        modelId,
        markDown: (e) => markProviderDown(name, modelId, e),
      });
    }
  }


  const perProvider = new Map<string, number>();
  for (const c of candidates) perProvider.set(c.provider, (perProvider.get(c.provider) ?? 0) + 1);
  console.info(`[providers] ready: ${[...perProvider].map(([name, n]) => `${name}=${n}`).join(", ") || "none"}`);
  return candidates;
}

/**
 * Order candidates so the paid and direct providers (Lovable, Gemini, Groq,
 * Cerebras) are tried before the free OpenRouter catalog, which is often
 * rate-limited. Each provider has its own attempt budget, so none can use up
 * the others' tries.
 */
function orderForRotation(candidates: ProviderResult[]): ProviderResult[] {
  // Google direct first: it is the reliable answer while Lovable has no credits.
  // Most recent answer first; models that have never answered keep their list order.
  const gemini = candidates
    .filter((c) => c.provider === "gemini")
    .sort((a, b) => (answeredAt.get(b.label) ?? 0) - (answeredAt.get(a.label) ?? 0));
  const or = candidates.filter((c) => c.provider === "openrouter");
  const rest = candidates.filter((c) => c.provider !== "gemini" && c.provider !== "openrouter");
  return [...gemini, ...rest, ...or];
}

/**
 * Resolve the best available free model. Returns a single model that walks
 * a bounded rotation (a few models per generation) across providers.
 */
export async function resolveFreeModel(
  keys: ResolvedKeys,
): Promise<ProviderResult | null> {
  let candidates = await buildCandidates(keys, false);
  if (candidates.length === 0) {
    // Everything is cooling down — wrap around and start from the top again.
    clearCooldowns();
    candidates = await buildCandidates(keys, true);
  }
  candidates = orderForRotation(candidates);

  const first = candidates[0];
  if (!first) return null;
  return {
    ...first,
    model: fallbackLanguageModel(candidates),
    label: `${first.label} (+${candidates.length - 1} fallbacks)`,
  };
}


export function noProviderError(): string {
  return "No free AI model is currently available. Add an OpenRouter key on Providers, or wait for cooled-down free models to recover.";
}
