import { OpenAICompatibleRuntime } from "../../../src/runtime/openaiCompatible/openaiCompatibleRuntime";
import { describe, expect, it, vi } from "vitest";
import { compatiblePresets, connectPreset } from "../../../src/runtime/compatiblePresets";
import { profileIdFor } from "../../../src/session/providerConfigStore";

describe("hosted Chat Completions presets", () => {
  it.each(compatiblePresets)("checks $label before selecting the model", async preset => {
    const store = vi.fn();
    const runtime = new OpenAICompatibleRuntime(async (url, init) => {
      expect(url).toBe(preset.baseUrl + "/chat/completions");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer fixture");
      const body = JSON.parse(String(init?.body)) as { model: string };
      expect(body.model).toBe(preset.modelId);
      return Response.json({ choices: [{ message: { role: "assistant", content: "OK" } }] });
    });
    const select = vi.fn(runtime.configure.bind(runtime));
    const key = "fixture";
    await connectPreset(preset, key, store, select, async (url, init) => {
      expect(url).toBe(preset.baseUrl + "/models");
      expect(init?.redirect).toBe("error");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer fixture");
      return Response.json({ data: [{ id: "unrelated" }, { id: preset.modelId }] });
    });
    expect(store).toHaveBeenCalledWith(profileIdFor("openai-compatible", preset.baseUrl), key);
    expect(select).toHaveBeenCalledWith({ provider: "openai-compatible", baseUrl: preset.baseUrl, modelId: preset.modelId, apiKey: key });
    await runtime.sendMessage({ sessionId: "test", workspacePath: ".", prompt: "Hello" }, () => {});
    expect(runtime.historyFor("test")?.at(-1)?.content).toBe("OK");
    expect(new Set(compatiblePresets.map(p => profileIdFor("openai-compatible", p.baseUrl))).size).toBe(compatiblePresets.length);
  });

  it("keeps the active provider and saved key when the catalog rejects the selection", async () => {
    const store = vi.fn();
    const select = vi.fn();
    for (const response of [new Response(null, { status: 401 }), Response.json({ data: [] })]) {
      await expect(connectPreset(compatiblePresets[0], "fixture", store, select, async () => response)).rejects.toThrow();
    }
    expect(store).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
  });
});
