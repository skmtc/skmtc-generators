import { PySnippet, PySubscript, toStringLiteral } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasString,
} from '@skmtc/core'
import { applyModifiers } from './modifiers.ts'

type TypedDictStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

/**
 * A string: `str`, or `Literal[…]` for an enum.
 *
 * A format gives `str` too. A `TypedDict` describes the data as
 * `json.loads` gives it, and that is a string for a date.
 */
export class TypedDictString extends PySnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: TypedDictLiteral | 'str'

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      TypedDictStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    const { enums = [] } = stringSchema

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    this.annotation = enums.length === 0
      ? 'str'
      : new TypedDictLiteral({ context, destinationPath, values: enums })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

type TypedDictLiteralArgs = {
  context: GenerateContextType
  destinationPath: string
  values: (string | null)[]
}

/** An enum: `Literal["pending", "shipped"]`. */
class TypedDictLiteral extends PySnippet {
  annotation: PySubscript

  constructor({ context, destinationPath, values }: TypedDictLiteralArgs) {
    super({ context })

    this.annotation = new PySubscript({
      value: 'Literal',
      items: values.map((value) => new LiteralValue(value)),
    })

    this.register({ imports: { typing: ['Literal'] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** One member of an enum. `null` is a member of an OpenAPI 3.1 enum. */
class LiteralValue {
  value: string | null

  constructor(value: string | null) {
    this.value = value
  }

  toString(): string {
    return this.value === null ? 'None' : toStringLiteral(this.value)
  }
}
