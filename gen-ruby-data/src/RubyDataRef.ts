import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyConstantRef } from '@skmtc/lang-ruby/RubyConstant'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyDataDeclaration, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import type { RubyDataNest } from './RubyDataClass.ts'
import { RubyDataPresence, type RubyDataValue } from './RubyDataConversion.ts'
import { RubyDataInstance } from './RubyDataInstance.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'
import { RubyDataPlain } from './RubyDataScalars.ts'
import { rubyDataEntry } from './mod.ts'

type RubyDataRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
  subject: RubyDataSubject
  nest: RubyDataNest | undefined
}

/**
 * A `$ref` where a value is written.
 *
 * - A model that is a `Data` class is a value of that class.
 * - A model that is an enum is a string. Its YARD type is the module
 *   that holds the values.
 * - Ruby has no name for any other model: an array, a map or a number is
 *   what it is. Such a reference is written as the schema of the model
 *   is.
 */
export class RubyDataRef extends RubySnippet {
  type = 'ref' as const
  modifiers: Modifiers
  target: RubyDataValue
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, ref, destinationPath, modifiers, subject, nest }:
      RubyDataRefArgs,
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

    const schema = context.resolveSchemaRefOnce(ref)
    const declaration = new RubyDataDeclaration(schema)

    // A component can say `nullable` itself. A declaration has no place
    // for that, so each reference to the component says it.
    const nullable = modifiers.nullable === true || declaration.nullable

    this.target = declaration.isSupported
      ? new RubyDataModel({
        context,
        ref,
        destinationPath,
        modifiers: { ...modifiers, nullable },
        subject,
        declaration,
      })
      : toRubyDataValue({
        context,
        destinationPath,
        schema,
        required: modifiers.required,
        // `nullable` beside the `$ref` adds to what the model says itself.
        nullable: modifiers.nullable === true ? true : undefined,
        subject,
        nest,
      })

    this.decode = this.target.decode
    this.encode = this.target.encode
    this.converts = this.target.converts
  }

  override toString(): string {
    return `${this.target}`
  }
}

type RubyDataModelArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
  subject: RubyDataSubject
  declaration: RubyDataDeclaration
}

/**
 * A reference to a model that has a declaration: the name of its class
 * or of its module, as the file reads it.
 *
 * The engine registers the import of the model, which Ruby writes as an
 * `autoload`. So a model can refer to itself, and two models can refer
 * to each other: the class is read when `from_hash` runs, and both files
 * are complete by then.
 */
class RubyDataModel extends RubySnippet {
  value: RubyDataInstance | RubyDataPlain
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, ref, destinationPath, modifiers, subject, declaration }:
      RubyDataModelArgs,
  ) {
    super({ context })

    // A cache hit reuses the model, and a miss builds it.
    const { settings } = toModelRef({
      context,
      ref,
      destinationPath,
      projection: RubyDataProjection,
      variant: 'main',
    })

    const name = new RubyConstantRef({
      name: settings.identifier.name,
      path: settings.exportPath,
      from: destinationPath,
    })

    // A value of an enum is its string, and the module names the values.
    this.value = declaration.object === undefined
      ? new RubyDataPlain({ context, modifiers, subject, name })
      : new RubyDataInstance({
        name,
        subject,
        presence: new RubyDataPresence(modifiers),
      })

    this.decode = this.value.decode
    this.encode = this.value.encode
    this.converts = this.value.converts
  }

  override toString(): string {
    return `${this.value}`
  }
}
