import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type FormDescriptionArgs = {
  context: GenerateContextType
  text: string
}

/** The description above the form. */
export class FormDescription extends SnippetBase {
  text: string

  constructor({ context, text }: FormDescriptionArgs) {
    super({ context })

    this.text = text
  }

  override toString(): string {
    return `<p className="text-muted-foreground">${this.text}</p>`
  }
}
