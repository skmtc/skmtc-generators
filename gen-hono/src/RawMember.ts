import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type RawMemberArgs = {
  context: GenerateContextType
  status: string
}

/**
 * `{ status: 200; body: string | ArrayBuffer | ReadableStream<Uint8Array> }`:
 * a response with a body that is not JSON, in the handler's result type.
 */
export class RawMember extends SnippetBase {
  status: string

  constructor({ context, status }: RawMemberArgs) {
    super({ context })

    this.status = status
  }

  override toString(): string {
    return `{ status: ${this.status}; body: string | ArrayBuffer | ReadableStream<Uint8Array> }`
  }
}
