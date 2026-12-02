import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { applyModifiers } from './modifiers.ts'
import { TypedDictLiteral } from './TypedDictLiteral.ts'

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
