/**
 * Fallback model metadata for ids the current configuration does not describe.
 *
 * The gateway's /v1/models listing carries ids only, and the bundled pi-ai
 * catalog lags the live lineup, so a newly published model would otherwise get
 * the route defaults (262k context). These are the published capacities for the
 * ids seen so far; an unknown id still works, it just keeps the route default.
 *
 * Only fills gaps: an id already present in the user's configuration keeps
 * whatever it already declares.
 */
export const MODEL_META = {
  'deepseek-v4.1-flash': { contextWindow: 1_000_000, maxTokens: 384_000, input: ['text', 'image'] },
  'deepseek-v4-pro': { contextWindow: 1_000_000, maxTokens: 384_000, input: ['text'] },
  'claude-haiku-5-5': { contextWindow: 1_000_000, maxTokens: 128_000, input: ['text', 'image'] },
  'gemini-4-argon': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'glm-5.2': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text'] },
  'glm-5.3': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text'] },
  'glm-5.3-flash': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text'] },
  'gpt-5.6-luna': { contextWindow: 1_050_000, maxTokens: 128_000, input: ['text', 'image'] },
  'gpt-6-luna': { contextWindow: 1_050_000, maxTokens: 128_000, input: ['text', 'image'] },
  'grok-4.7': { contextWindow: 500_000, maxTokens: 500_000, input: ['text', 'image'] },
  hy3: { contextWindow: 256_000, maxTokens: 128_000, input: ['text'] },
  hy4: { contextWindow: 1_024_000, maxTokens: 64_000, input: ['text'] },
  'hy4-preview': { contextWindow: 1_024_000, maxTokens: 64_000, input: ['text'] },
  'kimi-k2.7-code': { contextWindow: 1_048_576, maxTokens: 131_072, input: ['text'] },
  'kimi-k3': { contextWindow: 1_048_576, maxTokens: 131_072, input: ['text', 'image'] },
  'kimi-k3.1-pro': { contextWindow: 1_048_576, maxTokens: 131_072, input: ['text', 'image'] },
  'longcat-2.0': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text'] },
  'mimo-v2.6-flash': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text'] },
  'mimo-v2.6-pro': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text'] },
  'minimax-m3': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text', 'image'] },
  'minimax-m3.1-flash': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text', 'image'] },
  'qwen3.7-plus': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'qwen3.8-flash': { contextWindow: 1_000_000, maxTokens: 131_072, input: ['text', 'image'] },
  'qwen3.8-max': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'step-5-preview': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'beam-free': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text'] },
  'muse-spark-1.2-contributor': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'muse-spark-1.3-contributor': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text', 'image'] },
  'iceman-contributor-free': { contextWindow: 1_000_000, maxTokens: 65_536, input: ['text'] },
}
