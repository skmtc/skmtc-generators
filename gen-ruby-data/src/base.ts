import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { rubyObjectMethods } from '@skmtc/lang-ruby/keywords'
import type { RubyIdentifierType } from '@skmtc/lang-ruby/RubyIdentifier'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { toInlineConstantName } from '@skmtc/lang-ruby/toInlineConstantName'
import { toRubyModelProjectionBase } from '@skmtc/lang-ruby/toRubyModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Ruby module. Every
// generated file is in that one folder, because the files of one folder
// are one module and refer to each other by name alone.

/**
 * The two expressions that hold one value: `json` holds the value as
 * `JSON.parse` reads it, and `ruby` holds the value of the `Data` class.
 */
export type RubyDataSubject = {
  json: string
  ruby: string
}

/** The item of an array, inside the block of `map`. */
export const ITEM: RubyDataSubject = { json: 'item', ruby: 'item' }

/** The value of a hash, inside the block of `transform_values` or `then`. */
export const VALUE: RubyDataSubject = { json: 'value', ruby: 'value' }

/** The Ruby class of a string format. */
export type FormatType = {
  /** The class: `Time`. */
  name: string
  /** The library of the standard library that has the two methods below. */
  library: string
  /** The method of the class that reads the string: `iso8601`, for `Time.iso8601`. */
  decode: string
  /** The method of the value that writes the string: `iso8601`. */
  encode: string
}

/**
 * The string formats that are not a Ruby `String`: `Time` for a date and
 * time, and `Date` for a date. Both read and write ISO 8601, which is
 * what the two formats are.
 */
export const FORMAT_TYPES: ReadonlyMap<string, FormatType> = new Map([
  ['date-time', {
    name: 'Time',
    library: 'time',
    decode: 'iso8601',
    encode: 'iso8601',
  }],
  ['date', {
    name: 'Date',
    library: 'date',
    decode: 'iso8601',
    encode: 'iso8601',
  }],
])

/** The method of a `Data` class that reads the JSON object. */
export const FROM_HASH = 'from_hash'

/** The method of a `Data` value that writes the JSON object. */
export const TO_H = 'to_h'

/**
 * The names that a member cannot have: the methods of every Ruby object
 * and of a `Data` value, and the method that reads the JSON object.
 */
const reservedMembers: ReadonlySet<string> = new Set([
  ...rubyObjectMethods,
  FROM_HASH,
])

/**
 * The name of the member of a property: `shipTo` is `ship_to`. A name
 * that a method of the value has gets a trailing underscore: a member
 * `class` would replace `order.class`.
 */
export const toMemberName = (key: string): string => {
  const name = new RubyName(key).toSnake()

  return reservedMembers.has(name) ? `${name}_` : name
}

/** The name of the constant of an enum value: `in-stock` is `IN_STOCK`. */
export const toConstantName = (value: string): string =>
  new RubyName(value).toScreaming()

/**
 * The name of the class of an inline object, from where it is in the
 * document: `OrderShipTo`.
 */
export const toInlineClassName = (stackTrail: StackTrail): string =>
  toInlineConstantName(stackTrail)

/**
 * The file of the class of an inline object: one file for each, named
 * after the class, as a model has. A component of the same name has the
 * same file, and the run then fails with a message that names both
 * schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineClassPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${new RubyName(name).toFileName()}.rb`,
    context.settings?.generatedSuffix ?? '.generated',
  )

type IsSupportedArgs = {
  ref: RefParts
  context: GenerateContextType
}

/**
 * Whether Ruby has a declaration for a model.
 *
 * - An object with properties is a `Data` class.
 * - A string with an enum is a module with a constant for each value.
 * - Ruby has no name for any other type: an array, a map, a number, a
 *   union. Such a model has no declaration, and a reference to it is
 *   written as the model's own schema is (`RubyDataRef`).
 */
export const isSupported = ({ ref, context }: IsSupportedArgs): boolean => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return !isEmpty(schema.properties ?? {})
    case 'string':
      return schema.enums !== undefined
    default:
      return false
  }
}

/**
 * The kind of a model's declaration. A `Data` class is a value that a
 * constant holds: `Order = Data.define(…)`. The one other declaration is
 * the module of an enum: `module OrderStatus`.
 */
export const toIdentifierType = (
  ref: RefParts,
  context: GenerateContextType,
): RubyIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  return {
    type: schema.type === 'object' && isSupported({ ref, context })
      ? 'constant'
      : 'module',
  }
}

export const RubyDataBase = toRubyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The name of the constant, from the ref only. `toModelName` names a
  // component by its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return new RubyName(toModelName(ref)).toConstant()
  },

  toIdentifierType,

  // One file for each model, at the top of the module.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${new RubyName(name).toFileName()}.rb`
  },
})
