import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type LabelPropArgs = {
  context: GenerateContextType
  label: string
}

/** `label="Flavor"`: the prop of an input that holds its label. */
export class LabelProp extends SnippetBase {
  label: string

  constructor({ context, label }: LabelPropArgs) {
    super({ context })

    this.label = label
  }

  override toString(): string {
    return `label="${this.label}"`
  }
}
