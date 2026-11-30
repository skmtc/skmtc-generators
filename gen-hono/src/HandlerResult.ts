import { SnippetBase } from '@skmtc/core'
import type { GenerateContextType, Stringable } from '@skmtc/core'
import { List } from '@skmtc/lang-typescript'

type HandlerResultArgs = {
  context: GenerateContextType
  /** One member for each status the operation names. */
  members: Stringable[]
}

/**
 * `{ status: 200; body: … } | { status: 404; body: … }`: what a handler
 * returns. A status the operation does not name, or the body of another
 * status, does not compile.
 */
export class HandlerResult extends SnippetBase {
  members: List<Stringable[], ' | '>

  constructor({ context, members }: HandlerResultArgs) {
    super({ context })

    this.members = new List(members, { separator: ' | ' })
  }

  override toString(): string {
    return `${this.members}`
  }
}
