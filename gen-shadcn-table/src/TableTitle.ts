import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type TableTitleArgs = {
  context: GenerateContextType
  text: string
}

/** The title above the table. */
export class TableTitle extends SnippetBase {
  text: string

  constructor({ context, text }: TableTitleArgs) {
    super({ context })

    this.text = text
  }

  override toString(): string {
    return `<h2 className="text-2xl font-semibold tracking-tight">${this.text}</h2>`
  }
}
