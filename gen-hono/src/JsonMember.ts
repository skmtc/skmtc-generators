import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JsonMemberArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** A status, or `OtherStatus` for the `default` response. */
  status: Stringable
  schemaName: string
}

/**
 * `{ status: 200; body: z.input<typeof user> }`: a response with a JSON body,
 * in the handler's result type. The body is typed by what its schema takes,
 * because the route parses it before it is served.
 */
export class JsonMember extends TsSnippet {
  status: Stringable
  schemaName: string

  constructor({ context, destinationPath, status, schemaName }: JsonMemberArgs) {
    super({ context })

    this.status = status
    this.schemaName = schemaName

    this.register({ imports: { zod: ['z'] }, destinationPath })
  }

  override toString(): string {
    return `{ status: ${this.status}; body: z.input<typeof ${this.schemaName}> }`
  }
}
