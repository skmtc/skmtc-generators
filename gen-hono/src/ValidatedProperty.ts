import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValidatedPropertyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  schemaName: string
}

/**
 * `query: z.output<typeof getApiUsersQuery>`: one checked part of the request,
 * in the handler's input type. It is typed by what its validator gives.
 */
export class ValidatedProperty extends TsSnippet {
  key: string
  schemaName: string

  constructor({ context, destinationPath, key, schemaName }: ValidatedPropertyArgs) {
    super({ context })

    this.key = key
    this.schemaName = schemaName

    this.register({ imports: { zod: ['z'] }, destinationPath })
  }

  override toString(): string {
    return `${this.key}: z.output<typeof ${this.schemaName}>`
  }
}
