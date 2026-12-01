import { PyList, PyParameter, PySnippet } from '@skmtc/lang-python'
import { toPydanticType } from '@skmtc/gen-pydantic'
import { toTypedDictType } from '@skmtc/gen-typeddict'
import type {
  GenerateContextType,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'

type BodyParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * The kinds of value that have a `TypedDict` beside their model: a
 * reference to a model, and an inline object.
 */
const modelTypes: ReadonlySet<string> = new Set(['ref', 'object'])

/**
 * The `body` parameter of a method.
 *
 * ```python
 * body: NewPet | NewPetDict
 * ```
 *
 * A caller gives the pydantic model or a plain dict with the keys of the
 * wire. The `TypedDict` of gen-typeddict gives the dict its type, so a
 * type checker reads `{"name": "Rex"}` as a `NewPetDict`. A body that is
 * not a model (a list, a string) has one type.
 */
export class BodyParameter extends PySnippet {
  model: TypeSystemValue
  parameter: PyParameter

  constructor(
    { context, destinationPath, schema, required }: BodyParameterArgs,
  ) {
    super({ context })

    this.model = toPydanticType({ schema, required, destinationPath, context })

    this.parameter = new PyParameter({
      name: 'body',
      type: modelTypes.has(this.model.type)
        ? PyList.toUnion([
          this.model,
          toTypedDictType({ schema, required, destinationPath, context }),
        ])
        : this.model,
      defaultValue: required ? undefined : 'None',
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
