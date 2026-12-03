import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  RubyConstantRef,
  RubyNestedConstant,
} from '@skmtc/lang-ruby/RubyConstant'
import { RubyHash } from '@skmtc/lang-ruby/RubyHash'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardHash, RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import {
  RubyDataIndexFile,
  RubyDataInlineFile,
  RubyDataNestedName,
  type RubyDataSubject,
  VALUE,
} from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import { RubyDataClass, type RubyDataNest } from './RubyDataClass.ts'
import {
  RubyDataElements,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'
import { RubyDataInstance } from './RubyDataInstance.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'
import { RubyDataUnknown } from './RubyDataScalars.ts'

type RubyDataObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
  /** The class that holds the value, when one does. */
  nest: RubyDataNest | undefined
}

/**
 * An object where a value is written: in a member, in an array.
 *
 * With properties it is a `Data` class, which a member can only name.
 * Inside a class, the class holds it: `Order::Gift`
 * ({@link RubyDataNestedClass}). With no class around it, such as the
 * body of a request, it has a file of its own
 * ({@link RubyDataInlineClass}).
 *
 * With no property it is a hash: `Hash{String => Integer}` for an object
 * with `additionalProperties`, and `Hash{String => Object}` for one that
 * says nothing about its values.
 */
export class RubyDataObject extends RubySnippet {
  type = 'object' as const
  modifiers: Modifiers
  value: RubyDataNestedClass | RubyDataInlineClass | RubyDataMap
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(args: RubyDataObjectArgs) {
    super({
      context: args.context,
      generatorKey: args.generatorKey,
      stackTrail: args.objectSchema.stackTrail.clone(),
    })

    this.modifiers = args.modifiers

    this.value = isEmpty(args.objectSchema.properties ?? {})
      ? new RubyDataMap({
        ...args,
        schema: args.objectSchema.additionalProperties,
      })
      : args.nest === undefined
      ? new RubyDataInlineClass(args)
      : new RubyDataNestedClass({ ...args, nest: args.nest })

    this.decode = this.value.decode
    this.encode = this.value.encode
    this.converts = this.value.converts
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RubyDataNestedClassArgs = RubyDataObjectArgs & {
  nest: RubyDataNest
}

/**
 * An inline object inside a class: a `Data` class that the class holds,
 * declared below it in the same file.
 *
 * ```ruby
 * # The gift of an order.
 * Order::Gift = ::Data.define(:wrap) do
 *   …
 * end
 * ```
 *
 * The name is the place of the object inside its class, so a component
 * cannot have it: the property `amount` of `Transfer` is
 * `Transfer::Amount`, and a component `TransferAmount` stays apart.
 */
export class RubyDataNestedClass extends RubySnippet {
  name: RubyNestedConstant
  value: RubyDataClass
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
      nest,
    }: RubyDataNestedClassArgs,
  ) {
    super({ context, generatorKey })

    const { name } = new RubyDataNestedName({
      stackTrail: objectSchema.stackTrail,
      owner: nest.stackTrail,
    })

    this.name = new RubyNestedConstant({ owner: nest.name, name })

    this.value = new RubyDataClass({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      name: this.name,
    })

    this.instance = new RubyDataInstance({
      name: this.name,
      subject,
      presence: new RubyDataPresence(modifiers),
    })

    this.decode = this.instance.decode
    this.encode = this.instance.encode

    nest.add(name, this)
  }

  override toString(): string {
    return `${this.instance}`
  }
}

/**
 * An inline object that no class holds, such as the body of a request: a
 * `Data` class declared in a file of its own, and its name.
 *
 * The engine makes the declaration (`insertNormalizedModel`), under the
 * name that the place of the schema gives. So each walk of one schema
 * gives one class, from any file.
 */
class RubyDataInlineClass extends RubySnippet {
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

    const file = new RubyDataInlineFile({
      context,
      stackTrail: objectSchema.stackTrail,
    })

    this.instance = new RubyDataInstance({
      name: new RubyConstantRef({
        name: file.name,
        path: file.path,
        from: destinationPath,
      }),
      subject,
      presence: new RubyDataPresence(modifiers),
    })

    this.decode = this.instance.decode
    this.encode = this.instance.encode

    context.insertNormalizedModel(RubyDataProjection, {
      schema: objectSchema,
      fallbackName: file.name,
      destinationPath: file.path,
    })

    this.register({
      imports: [{ path: file.path, name: file.name }],
      destinationPath,
    })

    this.register({
      imports: [{ path: file.path, name: file.name }],
      destinationPath: new RubyDataIndexFile(context).path,
    })
  }

  override toString(): string {
    return `${this.instance}`
  }
}

type RubyDataMapValuesArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  /** `additionalProperties` of the object. */
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  nest: RubyDataNest | undefined
}

/**
 * The value of each key of a map, inside the block of
 * `transform_values`. An object that says nothing about its values
 * (`additionalProperties: true`, an empty schema, or none) gives
 * `Object`.
 */
export class RubyDataMapValues {
  value: RubyDataValue

  constructor(
    { context, generatorKey, destinationPath, schema, nest }:
      RubyDataMapValuesArgs,
  ) {
    this.value = typeof schema !== 'object' || isEmpty(schema)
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
        nest,
      })
  }
}

type RubyDataMapArgs = RubyDataMapValuesArgs & {
  modifiers: Modifiers
  subject: RubyDataSubject
}

/**
 * A hash with string keys: `Hash{String => Integer}`. An object that
 * says nothing about its values gives `Hash{String => Object}`.
 */
class RubyDataMap extends RubySnippet {
  values: RubyDataValue
  yard: RubyYardNilable
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers,
      subject,
      nest,
    }: RubyDataMapArgs,
  ) {
    super({ context, generatorKey })

    const presence = new RubyDataPresence(modifiers)

    this.values = new RubyDataMapValues({
      context,
      generatorKey,
      destinationPath,
      schema,
      nest,
    }).value

    this.yard = new RubyYardNilable({
      type: new RubyYardHash(this.values),
      nilable: presence.nilable,
    })

    const elements = new RubyDataElements({
      subject,
      presence,
      method: 'transform_values',
      elementSubject: VALUE,
      element: this.values,
      empty: new RubyHash([]),
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `${this.yard}`
  }
}
