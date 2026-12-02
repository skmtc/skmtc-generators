import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasString } from '@skmtc/core/OasString'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { SchemaType } from '@skmtc/core/TypeSystem'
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
  /**
   * The digits of the fraction of a second that `encode` writes:
   * `iso8601(6)`. With none, `encode` has no argument.
   */
  digits: number | undefined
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
    digits: 6,
  }],
  ['date', {
    name: 'Date',
    library: 'date',
    decode: 'iso8601',
    encode: 'iso8601',
    digits: undefined,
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
const MODELS_FOLDER = 'models'

/**
 * The folder of the classes of inline objects that no class holds, which
 * is the module `Inline` of the root module. A component is always in
 * `Models`, and the name of a service ends in `Service`, so no generated
 * name is `Inline` in the root module. An inline class also reads a
 * component as `Models::Owner` from there, even when a component has the
 * name `Models`.
 */
const INLINE_FOLDER = 'inline'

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
 * a request: its name, from its place in the document, and its file in
 * the folder of inline classes (`Inline::PetsPostBody`). The
 * engine adds the suffix of generated files to the path of a model. This
 * path gets the same one.
 */
export class RubyDataInlineFile {
  name: string
  path: string

  constructor({ context, stackTrail }: RubyDataInlineFileArgs) {
    this.name = toInlineConstantName(stackTrail)

    this.path = applyGeneratedSuffix(
      `@/${INLINE_FOLDER}/${new RubyName(this.name).toFileName()}.rb`,
      context.settings?.generatedSuffix ?? '.generated',
    )
  }
}

type RubyDataNestedNameArgs = {
  /** The place of the inline object in the document. */
  stackTrail: StackTrail
  /** The place of the class that holds it. */
  owner: StackTrail
}

/**
 * The name of the class of an inline object inside the class that holds
 * it: the property `shipTo` of `Order` gives `ShipTo`, for
 * `Order::ShipTo`. A component cannot have that name.
 */
export class RubyDataNestedName {
  name: string

  constructor({ stackTrail, owner }: RubyDataNestedNameArgs) {
    this.name = toInlineConstantName(stackTrail, owner)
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

  constructor(schema: SchemaType) {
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
