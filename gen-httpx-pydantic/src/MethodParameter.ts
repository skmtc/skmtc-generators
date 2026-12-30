import { nothing, Present } from '@skmtc/core/Nothing'
import { PyParameter, PySnippet } from '@skmtc/lang-python'
import { toPydanticType } from '@skmtc/gen-pydantic'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The final Python name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `pet_id: int`, `limit: int | None = None`,
 * `body: NewPet`.
 *
 * Its type is the annotation that gen-pydantic writes for the schema, so
 * a `$ref` is the name of its model, with its import.
 */
export class MethodParameter extends PySnippet {
  parameter: PyParameter

  constructor(
    { context, destinationPath, name, schema, required }: MethodParameterArgs,
  ) {
    super({ context })

    this.parameter = new PyParameter({
      name,
      type: new Present(
        toPydanticType({ schema, required, destinationPath, context }),
      ),
      defaultValue: required ? nothing : new Present('None'),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
