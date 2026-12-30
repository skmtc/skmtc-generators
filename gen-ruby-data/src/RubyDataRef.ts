import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { toRefPointer } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { RubyConstantRef } from '@skmtc/lang-ruby/RubyConstant'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyDataDeclaration, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import { RubyDataPresence, type RubyDataValue } from './RubyDataConversion.ts'
import { RubyDataInstance } from './RubyDataInstance.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'
import { RubyDataPlain, RubyDataUnknown } from './RubyDataScalars.ts'
import { rubyDataEntry } from './mod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RubyDataRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
  subject: RubyDataSubject
  /** The pointer of each component that is written in place on the way to the `$ref`. */
  inPlace: readonly string[]
}

/**
 * A `$ref` where a value is written.
 *
 * - A model that is a `Data` class is a value of that class.
 * - A model that is an enum is a string. Its YARD type is the module
 *   that holds the values.
 * - Ruby has no name for any other model: an array, a map or a number is
 *   what it is. Such a reference is written as the schema of the model
 *   is ({@link RubyDataInPlace}).
 */
export class RubyDataRef extends RubySnippet {
  type = 'ref' as const
  modifiers: Modifiers
  target: RubyDataValue
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, ref, destinationPath, modifiers, subject, inPlace }:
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
    const nullable = modifiers.nullable || declaration.nullable

    this.target = declaration.isSupported
      ? new RubyDataModel({
        context,
        ref,
        destinationPath,
        modifiers: { ...modifiers, nullable },
        subject,
        declaration,
      })
      : new RubyDataInPlace({
        context,
        ref,
        destinationPath,
        modifiers: { ...modifiers, nullable },
        subject,
        schema,
        inPlace,
      }).value

    this.decode = this.target.decode
    this.encode = this.target.encode
    this.converts = this.target.converts
  }

  override toString(): string {
    return `${this.target}`
  }
}

type RubyDataInPlaceArgs = RubyDataRefArgs & {
  /** The schema of the model that the `$ref` names. */
  schema: SchemaType
}

/**
 * A reference to a model that Ruby has no declaration for: the value of
 * the model, written in place of the reference.
 *
 * Such a model can refer back to itself, through any number of others: a
 * list whose items are such lists. Only a class has a name that ends the
 * cycle, so the reference that closes it is `Object`, a value that stays as
 * `JSON.parse` read it: `Array<Object>`.
 */
class RubyDataInPlace {
  value: RubyDataValue

  constructor(
    { context, ref, destinationPath, modifiers, subject, schema, inPlace }:
      RubyDataInPlaceArgs,
  ) {
    const pointer = toRefPointer(ref)

    this.value = inPlace.includes(pointer)
      ? new RubyDataUnknown({ context, modifiers, subject })
      : toRubyDataValue({
        context,
        destinationPath,
        schema,
        required: modifiers.required,
        // What the model says itself, and `nullable` beside the `$ref`.
        nullable: modifiers.nullable,
        subject,
        inPlace: [...inPlace, pointer],
      })
  }
}

type RubyDataModelArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
    this.value = declaration.object.isNothing()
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
