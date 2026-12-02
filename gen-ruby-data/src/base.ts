import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyLocal } from '@skmtc/lang-ruby/RubyExpression'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { toInlineConstantName } from '@skmtc/lang-ruby/toInlineConstantName'
import { toRubyModelProjectionBase } from '@skmtc/lang-ruby/toRubyModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the root module of the
// SDK. Every model is in the folder `models` below it, which is the
// module `Models`. So a model cannot have the name of a class of the
// root module, such as a hand-written `Client` or `Error`.

/**
 * The two expressions that hold one value: `json` holds the value as
 * `JSON.parse` reads it, and `ruby` holds the value of the `Data` class.
 */
export type RubyDataSubject = {
  json: Stringable
  ruby: Stringable
}

/** The item of an array, inside the block of `map`. */
export const ITEM: RubyDataSubject = {
  json: new RubyLocal('item'),
  ruby: new RubyLocal('item'),
}

/** The value of a hash, inside the block of `transform_values`. */
export const VALUE: RubyDataSubject = {
  json: new RubyLocal('value'),
  ruby: new RubyLocal('value'),
}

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

/** The method of a `Data` value that gives its JSON object. */
export const AS_JSON = 'as_json'

/** The method of a `Data` value that gives its JSON text. */
export const TO_JSON = 'to_json'

/** The constant of an enum module that holds every value. */
export const ALL = 'ALL'

/** The names that a member cannot have: the methods that each class declares. */
export const RESERVED_MEMBERS: readonly string[] = [AS_JSON, TO_JSON]

/** The folder of the models, which is the module `Models`. */
const MODELS_FOLDER = 'models'

/**
 * The file that names the file of each model, so that a program loads
 * one file and reads any model: `models.generated.rb`.
 */
export class RubyDataIndexFile {
  path: string

  constructor(context: GenerateContextType) {
    this.path = applyGeneratedSuffix(
      `@/${MODELS_FOLDER}.rb`,
      context.settings?.generatedSuffix ?? '.generated',
    )
  }
}

type RubyDataInlineFileArgs = {
  context: GenerateContextType
  /** The place of the inline object in the document. */
  stackTrail: StackTrail
}

/**
 * The class of an inline object that no class holds, such as the body of
 * a request: its name, from its place in the document, and its file. The
 * engine adds the suffix of generated files to the path of a model. This
 * path gets the same one.
 */
export class RubyDataInlineFile {
  name: string
  path: string

  constructor({ context, stackTrail }: RubyDataInlineFileArgs) {
    this.name = toInlineConstantName(stackTrail)

    this.path = applyGeneratedSuffix(
      `@/${MODELS_FOLDER}/${new RubyName(this.name).toFileName()}.rb`,
      context.settings?.generatedSuffix ?? '.generated',
    )
  }
}

/**
 * The declaration that Ruby has for a model.
 *
 * - An object with properties is a `Data` class: `object` holds it.
 * - A string with an enum is a module with a constant for each value:
 *   `enumeration` holds it.
 * - Ruby has no name for any other type: an array, a map, a number, a
 *   union. Such a model has no declaration, and a reference to it is
 *   written as the model's own schema is (`RubyDataRef`).
 *
 * The entry, the kind of the identifier and a reference all read the
 * rule here.
 */
export class RubyDataDeclaration {
  object: OasObject | undefined = undefined
  enumeration: OasString | undefined = undefined
  /** Whether the model says `nullable` itself. */
  nullable: boolean

  constructor(schema: OasSchema | OasRef<'schema'>) {
    this.nullable = 'nullable' in schema && schema.nullable === true

    // The lint rule allows this choice in a function named `isSupported`
    // or `toIdentifierType`. Both read it here, so the rule is in one place.
    // deno-lint-ignore skmtc/single-dispatch
    switch (schema.type) {
      case 'object':
        this.object = isEmpty(schema.properties ?? {}) ? undefined : schema
        break
      case 'string':
        this.enumeration = schema.enums === undefined ? undefined : schema
        break
      default:
    }
  }

  get isSupported(): boolean {
    return this.object !== undefined || this.enumeration !== undefined
  }
}

export const RubyDataBase = toRubyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The name of the constant, from the ref only. `toModelName` names a
  // component by its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return new RubyName(toModelName(ref)).toConstant()
  },

  // A `Data` class is a value that a constant holds:
  // `Order = ::Data.define(…)`. The one other declaration is the module
  // of an enum: `module OrderStatus`.
  toIdentifierType(ref, context) {
    const { object } = new RubyDataDeclaration(
      context.resolveSchemaRefOnce(ref),
    )

    return { type: object === undefined ? 'module' : 'constant' }
  },

  // One file for each model, in the folder of the models.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${MODELS_FOLDER}/${new RubyName(name).toFileName()}.rb`
  },
})
