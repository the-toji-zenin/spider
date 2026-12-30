import { profileIdFor } from "../session/providerConfigStore";
import type { RuntimeProviderConfig } from "./runtimeTypes";

// Only Chat Completions services with a model list. Other protocols use their own runtimes.
export const compatiblePresets = [
  { label: "OpenAI", baseUrl: "https://api.openai.com/v1", modelId: "gpt-4.1-mini" },
  { label: "DeepSeek", baseUrl: "https://api.deepseek.com", modelId: "deepseek-flash" },
  { label: "Deftrouter", baseUrl: "https://api.deftrouter.com/v1", modelId: "gpt-6.3-astra" },
] as const;

export async function connectPreset(
  preset: (typeof compatiblePresets)[number],
  key: string,
  store: (profileId: string, key: string) => Promise<void>,
  select: (config: RuntimeProviderConfig) => Promise<void>,
  request: typeof fetch = fetch,
): Promise<void> {
  const { baseUrl, modelId } = preset;
  const response = await request(baseUrl + "/models", {
    headers: { Authorization: "Bearer " + key },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Cannot list models");
  const catalog = (await response.json()) as { data?: { id: string }[] };
  if (!Array.isArray(catalog.data) || !catalog.data.some(model => model.id === modelId)) {
    throw new Error("Model unavailable");
  }
  await store(profileIdFor("openai-compatible", baseUrl), key);
  await select({ provider: "openai-compatible", baseUrl, modelId, apiKey: key });
}
