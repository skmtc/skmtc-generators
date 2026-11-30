import { SnippetBase } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { EmptyMember } from './EmptyMember.ts'

type EmptyCaseArgs = {
  context: GenerateContextType
  status: string
}

/** A response the document gives no content: served with no body. */
export class EmptyCase extends SnippetBase {
  status: string
  member: EmptyMember

  constructor({ context, status }: EmptyCaseArgs) {
    super({ context })

    this.status = status
    this.member = new EmptyMember({ context, status })
  }

  override toString(): string {
    return `case ${this.status}:
        return c.body(null, ${this.status})`
  }
}
