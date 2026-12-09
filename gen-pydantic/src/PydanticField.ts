import {
  PyCall,
  PyDocstring,
  PyKeywordArgument,
  PySnippet,
  toStringLiteral,
} from '@skmtc/lang-python'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toProse } from '@skmtc/core/toProse'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toPydanticType } from './Pydantic.ts'

type PydanticFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Python name: from `toFieldName`, and unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a model: its attribute, and its description as an
 * attribute docstring.
 *
 * ```python
 * ship_to: Address | None = Field(default=None, validation_alias="shipTo", serialization_alias="shipTo")
 * """Where the order goes."""
 * ```
 */
export class PydanticField extends PySnippet {
  key: string
  name: string
  type: TypeSystemValue
  assignment: FieldDefault | FieldAlias
  docstring: Maybe<PyDocstring>

  constructor(
    { context, destinationPath, key, name, property, required }:
      PydanticFieldArgs,
  ) {
    super({ context })

    this.key = key
    this.name = name

    this.type = toPydanticType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    // A name that differs from the key on the wire needs the key as alias.
    this.assignment = this.name === key
      ? new FieldDefault({ required })
      : new FieldAlias({ context, destinationPath, required, key })

    // A reference holds the raw text that the document gives next to it, so
    // `toProse` trims it and drops an empty one. A schema holds a `Maybe`. A
    // custom value has no description.
    const description = property.isRef()
      ? toProse(property.description)
      : 'description' in property
      ? property.description
      : nothing

    this.docstring = description.map((text) => new PyDocstring(text))
  }

  override toString(): string {
    return `${this.name}: ${this.type}${this.assignment}
${this.docstring}`
  }
}

/** What follows the type of a field whose name is its key: nothing, or `= None`. */
class FieldDefault {
  required: boolean

  constructor({ required }: { required: boolean }) {
    this.required = required
  }

  toString(): string {
    return this.required ? '' : ' = None'
  }
}

type FieldAliasArgs = {
  context: GenerateContextType
  destinationPath: string
  required: boolean
  key: string
}

/**
 * What follows the type of a field whose name is not its key:
 * `= Field(validation_alias="shipTo", serialization_alias="shipTo")`, with `default=None` when it is optional.
 */
class FieldAlias extends PySnippet {
  field: PyCall

  constructor({ context, destinationPath, required, key }: FieldAliasArgs) {
    super({ context })

    this.field = new PyCall({
      callee: 'Field',
      args: [
        required
          ? undefined
          : new PyKeywordArgument({ name: 'default', value: 'None' }),
        // Two arguments, not `alias`: a type checker takes the name of the
        // constructor parameter from `alias`, and would refuse the Python
        // name of the field. With these two it keeps the Python name, and
        // the key is still the name on the wire in both directions.
        new PyKeywordArgument({
          name: 'validation_alias',
          value: toStringLiteral(key),
        }),
        new PyKeywordArgument({
          name: 'serialization_alias',
          value: toStringLiteral(key),
        }),
      ],
    })

    this.register({ imports: { pydantic: ['Field'] }, destinationPath })
  }

  override toString(): string {
    return ` = ${this.field}`
  }
}
