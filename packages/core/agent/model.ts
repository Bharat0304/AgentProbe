import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";

/**
 * Build an OpenRouter chat model.
 * Pass a model id like "provider/model-name", or leave it out to use MODEL_TARGET.
 */
export function getModel(modelId?: string): LanguageModel {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const id = modelId ?? process.env.MODEL_TARGET;
  if (!id) throw new Error("No model id given and MODEL_TARGET is not set");

  return createOpenRouter({ apiKey }).chat(id);
}
