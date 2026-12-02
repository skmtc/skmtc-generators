import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'

type EmptyMemberArgs = {
  context: GenerateContextType
  /** A status, or `OtherStatus` for the `default` response. */
  status: Stringable
}

/** `{ status: 204 }`: a response with no body, in the handler's result type. */
export class EmptyMember extends SnippetBase {
  status: Stringable

  constructor({ context, status }: EmptyMemberArgs) {
    super({ context })

    this.status = status
  }

  override toString(): string {
    return `{ status: ${this.status} }`
  }
}
