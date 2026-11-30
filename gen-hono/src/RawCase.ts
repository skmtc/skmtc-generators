import { SnippetBase } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { toStringLiteral } from '@skmtc/lang-typescript'
import { RawMember } from './RawMember.ts'

type RawCaseArgs = {
  context: GenerateContextType
  status: string
  /** The media type the document gives the body. */
  contentType: string
}

/**
 * A response with a body that is not JSON: text, bytes or a stream. The
 * route serves what the handler gives, unread, under the media type of the
 * document.
 */
export class RawCase extends SnippetBase {
  status: string
  contentType: string
  member: RawMember

  constructor({ context, status, contentType }: RawCaseArgs) {
    super({ context })

    this.status = status
    this.contentType = contentType
    this.member = new RawMember({ context, status })
  }

  override toString(): string {
    return `case ${this.status}:
        return c.body(result.body, ${this.status}, { 'Content-Type': ${
      toStringLiteral(this.contentType)
    } })`
  }
}
