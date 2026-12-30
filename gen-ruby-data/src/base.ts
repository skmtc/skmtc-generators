import { isEmpty } from '@skmtc/core/isEmpty'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasString } from '@skmtc/core/OasString'
import { toModelName } from '@skmtc/core/refFns'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyLocal } from '@skmtc/lang-ruby/RubyExpression'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { toRubyModelProjectionBase } from '@skmtc/lang-ruby/toRubyModelProjectionBase'
import { toRubyIndexBase } from '@skmtc/lang-ruby/toRubyIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { RubyDataProjection } from './RubyDataProjection.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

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
  /**
   * The digits of the fraction of a second that `encode` writes:
   * `iso8601(6)`. With none, `encode` has no argument.
   */
  digits: Maybe<number>
}

/**
 * The string formats that are not a Ruby `String`: `Time` for a date and
 * time, and `Date` for a date. Both read and write ISO 8601, which is
 * what the two formats are.
 *
 * A `Time` is written with six digits of a second, so a value that is
 * read and sent back is the same instant down to the microsecond.
 */
export const FORMAT_TYPES: ReadonlyMap<string, FormatType> = new Map([
  ['date-time', {
    name: 'Time',
    library: 'time',
    decode: 'iso8601',
    encode: 'iso8601',
    digits: new Present(6),
  }],
  ['date', {
    name: 'Date',
    library: 'date',
    decode: 'iso8601',
    encode: 'iso8601',
    digits: nothing,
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

/**
 * The member that holds the keys of a JSON object that are not a
 * property, for an object with `additionalProperties` beside its
 * properties.
 */
export const ADDITIONAL_PROPERTIES = 'additional_properties'

/**
 * The hand-written constant that is the default of a member that can be
 * absent and can be `null`: `as_json` leaves out a member that holds it,
 * and writes `nil` as `null`. `base-files/omit.rb` in this package is a
 * copy to start from.
 */
export const OMIT = 'OMIT'

/** The hand-written file that declares {@link OMIT}, in the root module. */
export const OMIT_PATH = '@/omit.rb'

/** The folder of the models, which is the module `Models`. */
export const MODELS_FOLDER = 'models'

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
  object: Maybe<OasObject> = nothing
  enumeration: Maybe<OasString> = nothing
  /** Whether the model says `nullable` itself. */
  nullable: boolean

  constructor(schema: SchemaType) {
    this.nullable = 'nullable' in schema && schema.nullable

    // The lint rule allows this choice in a function named `isSupported`
    // or `toIdentifierType`. Both read it here, so the rule is in one place.
    // deno-lint-ignore skmtc/single-dispatch
    switch (schema.type) {
      case 'object':
        this.object = isEmpty(schema.properties) ? nothing : new Present(schema)
        break
      case 'string':
        this.enumeration = schema.enums.isNothing() ? nothing : new Present(schema)
        break
      default:
    }
  }

  get isSupported(): boolean {
    return !this.object.isNothing() || !this.enumeration.isNothing()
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

    return { type: object.isNothing() ? 'module' : 'constant' }
  },

  // One file for each model, in the folder of the models.
  toExportPath({ ref, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return toWorkspacePath(`@/${MODELS_FOLDER}/${new RubyName(name).toFileName()}.rb`)
  },
})

/**
 * The base of the file that names the file of each model. It is never
 * inserted: a model reads its path. It has no subject, so the run knows it
 * by one name, `models`. A Ruby constant starts with a capital, so no class
 * and no module has that name.
 */
export const RubyDataIndexBase = toRubyIndexBase<RubyDataProjection>({
  id: denoJson.name,
  toIdentifierName: () => MODELS_FOLDER,
  toIdentifierType: () => ({ type: 'module' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(`@/${MODELS_FOLDER}.rb`),
})
