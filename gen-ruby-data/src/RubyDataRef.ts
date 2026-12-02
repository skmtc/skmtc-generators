// No own-path export in core for toModelRef.
import { toModelRef } from '@skmtc/core'
import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { type RubyDataSubject, toIdentifierType } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import { RubyDataPresence, type RubyDataValue } from './RubyDataConversion.ts'
import { RubyDataInstance } from './RubyDataInstance.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'
import { rubyDataEntry } from './mod.ts'

type RubyDataRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
  subject: RubyDataSubject
}

/**
 * A `$ref` where a value is written.
 *
 * A model that is a `Data` class is a value of that class
 * ({@link RubyDataModel}). Ruby has no name for any other model: an enum
 * is a string, and an array, a map or a number is what it is. Such a
 * reference is written as the schema of the model is.
 */
export class RubyDataRef extends RubySnippet {
  type = 'ref' as const
  modifiers: Modifiers
  target: RubyDataValue
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, ref, destinationPath, modifiers, subject }: RubyDataRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: rubyDataEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.target = toIdentifierType(ref, context).type === 'constant'
      ? new RubyDataModel({ context, ref, destinationPath, modifiers, subject })
      : toRubyDataValue({
        context,
        destinationPath,
        schema: context.resolveSchemaRefOnce(ref),
        required: modifiers.required,
        // `nullable` beside the `$ref` adds to what the model says itself.
        nullable: modifiers.nullable === true ? true : undefined,
        subject,
      })

    this.decode = this.target.decode
    this.encode = this.target.encode
    this.converts = this.target.converts
  }

  override toString(): string {
    return `${this.target}`
  }
}

/**
 * A reference to a model that is a `Data` class: the name of the class.
 *
 * The engine registers the import of the class, which Ruby writes as an
 * `autoload`. So a model can refer to itself, and two models can refer
 * to each other: the class is read when `from_hash` runs, and both files
 * are complete by then.
 */
class RubyDataModel extends RubySnippet {
  name: string
  instance: RubyDataInstance
  decode: Stringable
  encode: Stringable
  converts = true

  constructor(
    { context, ref, destinationPath, modifiers, subject }: RubyDataRefArgs,
  ) {
    super({ context })

    // A cache hit reuses the model, and a miss builds it.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: RubyDataProjection,
      variant: 'main',
    }).settings.identifier.name

    // A component can say `nullable` itself. A class has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.instance = new RubyDataInstance({
      name: this.name,
      subject,
      presence: new RubyDataPresence({
        ...modifiers,
        nullable: modifiers.nullable === true ||
          ('nullable' in target && target.nullable === true),
      }),
    })

    this.decode = this.instance.decode
    this.encode = this.instance.encode
  }

  override toString(): string {
    return `${this.instance}`
  }
}
