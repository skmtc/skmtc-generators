import { SnippetBase } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'

type EmptyMemberArgs = {
  context: GenerateContextType
  status: string
}

/** `{ status: 204 }`: a response with no body, in the handler's result type. */
export class EmptyMember extends SnippetBase {
  status: string

  constructor({ context, status }: EmptyMemberArgs) {
    super({ context })

    this.status = status
  }

  override toString(): string {
    return `{ status: ${this.status} }`
  }
}
