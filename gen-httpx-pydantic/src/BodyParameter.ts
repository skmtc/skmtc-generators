import { PyList, PyParameter, PySnippet } from '@skmtc/lang-python'
import { toPydanticType } from '@skmtc/gen-pydantic'
import { toTypedDictType } from '@skmtc/gen-typeddict'
import type {
  GenerateContextType,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'

type BodyArgs = {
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
 * The type of a body that is a model: the pydantic model, or a plain dict
 * with the keys of the wire.
 *
 * ```python
 * NewPet | NewPetDict
 * NewPet | NewPetDict | None
 * ```
 *
 * The `TypedDict` of gen-typeddict gives the dict its type, so a type
 * checker reads `{"name": "Rex"}` as a `NewPetDict`. A body that is not
 * required can be `None`, and `None` is written once, after both.
 */
class ModelOrDict extends PySnippet {
  members: PyList<TypeSystemValue | string>

  constructor({ context, destinationPath, schema, required }: BodyArgs) {
    super({ context })

    this.members = PyList.toUnion([
      toPydanticType({ schema, required: true, destinationPath, context }),
      toTypedDictType({ schema, required: true, destinationPath, context }),
      required ? undefined : 'None',
    ])
  }

  override toString(): string {
    return `${this.members}`
  }
}

/**
 * The `body` parameter of a method.
 *
 * ```python
 * body: NewPet | NewPetDict
 * body: list[NewPet]
 * ```
 *
 * A caller gives the pydantic model or a plain dict. A body that is not a
 * model (a list, a string) has one type, the annotation that gen-pydantic
 * writes for it.
 */
export class BodyParameter extends PySnippet {
  parameter: PyParameter

  constructor({ context, destinationPath, schema, required }: BodyArgs) {
    super({ context })

    const type = toPydanticType({ schema, required, destinationPath, context })

    this.parameter = new PyParameter({
      name: 'body',
      type: modelTypes.has(type.type)
        ? new ModelOrDict({ context, destinationPath, schema, required })
        : type,
      defaultValue: required ? undefined : 'None',
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
