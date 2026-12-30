import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type FormTitleArgs = {
  context: GenerateContextType
  text: string
}

/** The title above the form. */
export class FormTitle extends SnippetBase {
  text: string

  constructor({ context, text }: FormTitleArgs) {
    super({ context })

    this.text = text
  }

  override toString(): string {
    return `<h2 className="text-2xl font-semibold tracking-tight">${this.text}</h2>`
  }
}
