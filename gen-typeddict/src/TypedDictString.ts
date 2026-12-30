import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { applyModifiers } from './modifiers.ts'
import { TypedDictLiteral } from './TypedDictLiteral.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TypedDictStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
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
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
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

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    // An empty enum is `str`, as a string with no enum.
    this.annotation = this.enums
      .map((values) =>
        values.length === 0
          ? nothing
          : new TypedDictLiteral({ context, destinationPath, values })
      )
      .valueOr('str')
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}
