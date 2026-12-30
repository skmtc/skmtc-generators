import type { GenerateContextType } from '@skmtc/core/generate'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toTsValue } from '@skmtc/gen-cli-typescript'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { BodySchema } from './OperationBody.ts'

/** Arguments for {@link ArgsBody}. */
type ArgsBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: BodySchema
  /** Whether the body has a raw media type next to the one that `schema` is for. */
  bytes: boolean
}

/**
 * The type of `body` in `args`: what the schema of the body says, as the
 * gen-typescript clone writes it. When the body has a raw media type as
 * well, a caller can give bytes in its place: `NewScript | Blob`.
 */
export class ArgsBody extends TsSnippet {
  value: TypeSystemValue
  bytes: boolean

  constructor({ context, destinationPath, schema, bytes }: ArgsBodyArgs) {
    super({ context })

    this.value = toTsValue({ schema, destinationPath, required: true, context })
    this.bytes = bytes
  }

  override toString(): string {
    return `${this.value}${this.bytes ? ' | Blob' : ''}`
  }
}
