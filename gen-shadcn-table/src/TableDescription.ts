import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type TableDescriptionArgs = {
  context: GenerateContextType
  text: string
}

/** The description above the table. */
export class TableDescription extends SnippetBase {
  text: string

  constructor({ context, text }: TableDescriptionArgs) {
    super({ context })

    this.text = text
  }

  override toString(): string {
    return `<p className="text-muted-foreground">${this.text}</p>`
  }
}
