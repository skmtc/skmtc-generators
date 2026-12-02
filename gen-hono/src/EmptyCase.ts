import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type EmptyCaseArgs = {
  context: GenerateContextType
  status: string
}

/** A response with no body: served with none. */
export class EmptyCase extends SnippetBase {
  status: string

  constructor({ context, status }: EmptyCaseArgs) {
    super({ context })

    this.status = status
  }

  override toString(): string {
    return `case ${this.status}:
        return c.body(null, ${this.status})`
  }
}
