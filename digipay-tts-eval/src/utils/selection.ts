import type { ModelSelection, TtsModel } from '../types/domain';

export function defaultSelection(model: TtsModel): ModelSelection {
  return {
    modelId: model.id,
    voice: model.voices[0],
    language: model.languages[0],
    params: Object.fromEntries(model.params.map((p) => [p.key, p.default])),
  };
}
