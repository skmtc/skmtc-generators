import { createEnumClass, defineAndRegister, KtSnippet } from '@skmtc/lang-kotlin'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { applyModifiers } from './modifiers.ts'
import { KotlinEnumEntries } from './KotlinEnumEntries.ts'
import { toSynthesizedName } from './toSynthesizedName.ts'
import { JAVA_TIME_PACKAGE, STRING_FORMAT_TYPES, toModelExportPath } from './lib.ts'
import { claimSynthesizedName } from './synthesizedNames.ts'

type KotlinStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

export class KotlinString extends KtSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers

  /** The synthesized enum class's name, when enum members forced one. */
  private reference: string | null = null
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

    // Kotlin has no anonymous enum type — an INLINE string enum is
    // synthesized as a named sibling `enum class` and referenced by name,
    // exactly like an inline object (the name derives from the schema's
    // stackTrail). A `null` member is the nullable-enum idiom, a fact
    // about the property, not an entry — KotlinEnumEntries filters it.
    const entries = stringSchema.enums
      .map((values: (string | null)[]) => values.filter((value) => value !== null))
      .valueOr([])

    if (entries.length > 0) {
      const name = toSynthesizedName(context, stringSchema.stackTrail)

      // Same claim as the inline-object site: collisions live at PACKAGE
      // scope and across convergent keys — a probe hit on a name from a
      // DIFFERENT position would silently substitute the wrong type, so
      // the registry throws instead. The THROWING name derivation is
      // also deliberate (vs the union machinery's soft degrade): an
      // enum widened to `String` would discard its members — no honest
      // fallback exists, so an underivable position fails the subject.
      const claim = claimSynthesizedName(context, {
        name,
        stackTrail: stringSchema.stackTrail,
      })

      // ONE placement policy for every synthesized declaration: its own
      // models-package file — see the inline-object site for why.
      const exportPath = toModelExportPath(context, name)

      if (claim === 'declare') {
        defineAndRegister(context, {
          identifier: createEnumClass(name),
          value: new KotlinEnumEntries({
            context,
            destinationPath: exportPath,
            stringSchema,
            generatorKey,
          }),
          destinationPath: exportPath,
        })
      }

      this.register({
        imports: { [exportPath]: [name] },
        destinationPath,
      })

      this.reference = name

      return
    }

    // Enums win: a format on an enum-valued string describes the members,
    // not the property's type.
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
    // SLOT(string): a plain string is `String`; an inline enum renders the
    // synthesized enum class's name. A top-level enum model never reaches
    // here — `KotlinProjection` declares it directly (see shape.ts).
    //
    // A mapped `format` renders its java.time type (STRING_FORMAT_TYPES).
    //
    // SLOT(string-constraints): minLength / maxLength / pattern live on
    // this.stringSchema; Kotlin's type system cannot express them, so they
    // are dropped rather than encoded.
    return applyModifiers(this.reference ?? this.formatType.valueOr('String'), this.modifiers)
  }
}
