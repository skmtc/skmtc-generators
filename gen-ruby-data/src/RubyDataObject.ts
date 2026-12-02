import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import { createConstant } from '@skmtc/lang-ruby/createIdentifier'
import { findInlineDefinition } from '@skmtc/lang-ruby/findInlineDefinition'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import {
  type RubyDataSubject,
  toInlineClassName,
  toInlineClassPath,
  VALUE,
} from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import { RubyDataClass } from './RubyDataClass.ts'
import {
  RubyDataElements,
  RubyDataNil,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'
import { RubyDataInstance } from './RubyDataInstance.ts'
import { RubyDataUnknown } from './RubyDataScalars.ts'

type RubyDataObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
}

/**
 * An object where a value is written: in a member, in an array.
 *
 * With properties it is a `Data` class, which a member can only name:
 * `RubyDataInlineClass` declares the class in a file of its own. With no
 * property it is a hash: `Hash{String => Integer}` for an object with
 * `additionalProperties`, and `Hash{String => Object}` for one that says
 * nothing about its values.
 */
export class RubyDataObject extends RubySnippet {
  type = 'object' as const
  modifiers: Modifiers
  value: RubyDataInlineClass | RubyDataMap
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      subject,
    }: RubyDataObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.value = isEmpty(objectSchema.properties ?? {})
      ? new RubyDataMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        modifiers,
        subject,
      })
      : new RubyDataInlineClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        modifiers,
        subject,
      })

    this.decode = this.value.decode
    this.encode = this.value.encode
    this.converts = this.value.converts
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * An inline object with properties: a `Data` class declared in a file of
 * its own, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one class, from any file.
 * A second schema with the same name stops the run
 * (`findInlineDefinition`): a component of that name has the same file.
 */
class RubyDataInlineClass extends RubySnippet {
  name: string
  instance: RubyDataInstance
  decode: Stringable
  encode: Stringable
  converts = true

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      subject,
    }: RubyDataObjectArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineClassName(objectSchema.stackTrail)

    this.instance = new RubyDataInstance({
      name: this.name,
      subject,
      presence: new RubyDataPresence(modifiers),
    })

    this.decode = this.instance.decode
    this.encode = this.instance.encode

    // The class has a file of its own, so that two files that use it
    // declare it once.
    const classPath = toInlineClassPath(this.name, context)

    findInlineDefinition(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath: classPath,
    }) ??
      this.defineAndRegister({
        identifier: createConstant(this.name),
        value: new RubyDataClass({
          context,
          generatorKey,
          destinationPath: classPath,
          objectSchema,
          name: this.name,
        }),
        destinationPath: classPath,
      })

    this.register({
      imports: [{ path: classPath, name: this.name }],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.instance}`
  }
}

type RubyDataMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
}

/**
 * A hash with string keys: `Hash{String => Integer}`. An object that
 * says nothing about its values (`additionalProperties: true`, an empty
 * schema, or none) gives `Hash{String => Object}`.
 */
class RubyDataMap extends RubySnippet {
  values: RubyDataValue
  nil: RubyDataNil
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers, subject }:
      RubyDataMapArgs,
  ) {
    super({ context, generatorKey })

    const presence = new RubyDataPresence(modifiers)

    this.nil = new RubyDataNil(presence)

    this.values = typeof schema !== 'object' || isEmpty(schema)
      ? new RubyDataUnknown({
        context,
        generatorKey,
        modifiers: { required: true },
        subject: VALUE,
      })
      : toRubyDataValue({
        context,
        destinationPath,
        schema,
        required: true,
        subject: VALUE,
      })

    const elements = new RubyDataElements({
      subject,
      presence,
      method: 'transform_values',
      elementSubject: VALUE,
      element: this.values,
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `Hash{String => ${this.values}}${this.nil}`
  }
}
