import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toRsSerdeType } from '@skmtc/gen-rust-serde'
import { RsParameter } from '@skmtc/lang-rust/RsFunction'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method, with the type of its schema:
 * `pet_id: String`, `limit: Option<i64>`, `body: NewPet`.
 *
 * A value that is not required is an `Option`, and the request leaves out
 * a `None`.
 */
export class MethodParameter extends RsSnippet {
  parameter: RsParameter

  constructor({ context, destinationPath, name, schema, required }: MethodParameterArgs) {
    super({ context })

    this.parameter = new RsParameter({
      name,
      type: toRsSerdeType({ schema, required, destinationPath, context }),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
