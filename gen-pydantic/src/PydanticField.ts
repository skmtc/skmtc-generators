import {
  PyCall,
  PyDocstring,
  PyKeywordArgument,
  PySnippet,
  toStringLiteral,
} from '@skmtc/lang-python'
import type {
  CustomValue,
  GenerateContextType,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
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
 * ship_to: Address | None = Field(default=None, alias="shipTo")
 * """Where the order goes."""
 * ```
 */
export class PydanticField extends PySnippet {
  key: string
  name: string
  type: TypeSystemValue
  assignment: FieldDefault | FieldAlias
  docstring: PyDocstring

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

    this.docstring = new PyDocstring(
      'description' in property ? property.description : undefined,
    )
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
 * `= Field(alias="shipTo")`, with `default=None` when it is optional.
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
        new PyKeywordArgument({ name: 'alias', value: toStringLiteral(key) }),
      ],
    })

    this.register({ imports: { pydantic: ['Field'] }, destinationPath })
  }

  override toString(): string {
    return ` = ${this.field}`
  }
}
