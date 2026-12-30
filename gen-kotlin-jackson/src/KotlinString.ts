import { KtSnippet } from '@skmtc/lang-kotlin'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { applyModifiers } from './modifiers.ts'
import { JAVA_TIME_PACKAGE, STRING_FORMAT_TYPES } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type KotlinStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class KotlinString extends KtSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers

  /** The `java.time` type this format maps to, when one does. */
  private formatType: Maybe<string> = nothing

  constructor(
    { context, stringSchema, generatorKey, modifiers, destinationPath }: KotlinStringArgs,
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

    // A string enum of two values or more arrives as a `$ref` to its
    // model (core 0.72), so an enum here has one value and renders as its
    // scalar, with the type of its format.
    this.formatType = stringSchema.format.map(
      (format) => STRING_FORMAT_TYPES.get(format) ?? nothing,
    )

    this.formatType.map((formatType) =>
      this.register({
        imports: { [JAVA_TIME_PACKAGE]: [formatType] },
        destinationPath
      })
    )
  }

  override toString(): string {
    // SLOT(string): a plain string is `String`. An enum model never
    // reaches here: `KotlinProjection` declares it directly (see shape.ts).
    //
    // A mapped `format` renders its java.time type (STRING_FORMAT_TYPES).
    //
    // SLOT(string-constraints): minLength / maxLength / pattern live on
    // this.stringSchema; Kotlin's type system cannot express them, so they
    // are dropped rather than encoded.
    return applyModifiers(this.formatType.valueOr('String'), this.modifiers)
  }
}
