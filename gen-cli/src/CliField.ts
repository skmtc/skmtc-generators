import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { match, P } from 'ts-pattern'
import { CliWords } from './CliWords.ts'
import {
  type FromFile,
  NO_PARAMETER_OVERRIDE,
  NO_PROPERTY_OVERRIDE,
  type ParameterOverride,
  type PropertyOverride,
  type Scalar,
} from './enrichments.ts'

/** Where a field's value is sent. */
export type CliLocation = 'path' | 'query' | 'header' | 'body'

/** Everything a field holds, as its subclass works it out. */
type CliFieldValues = {
  wireName: string
  wirePath: string[]
  group: Maybe<string>
  location: CliLocation
  name: CliWords
  named: boolean
  short: Maybe<string>
  description: Maybe<string>
  required: boolean
  mandatory: boolean
  deprecated: boolean
  hidden: boolean
  sensitive: boolean
  positional: boolean
  explode: boolean
  sentDefault: Maybe<Scalar | null>
  shownDefault: Maybe<unknown>
  choices: Maybe<Scalar[]>
  array: boolean
  fromFile: Maybe<FromFile>
  file: boolean
  schema: OasSchema
}

/**
 * One value the CLI sends: a parameter (`CliParameterField`) or a top-level
 * body property (`CliPropertyField`), with its overrides applied (spec R0).
 * Pure.
 */
export class CliField {
  /** The name the API knows it by: a parameter's name, or a body property's path joined with `.` (`location.lat`). */
  wireName: string
  /** Where the value goes in the body: `['location', 'lat']`. A parameter's is its name alone. */
  wirePath: string[]
  /**
   * For a body option inside a nested object, the words of that object's
   * options (`location` for `--location-lat`), so a missing one is reported
   * as cf does: `--location-lat is required when any --location-* flag is
   * set`. `nothing` for a top-level body option and a parameter.
   */
  group: Maybe<string>
  location: CliLocation
  name: CliWords
  /** Whether the name came from an override, so a clash is an error (spec R15). */
  named: boolean
  short: Maybe<string>
  /** `nothing` when the field has no description. */
  description: Maybe<string>
  /** Whether the API requires the value. `--schema` prints it. */
  required: boolean
  /** Whether commander requires the option. A body property is never mandatory: `--body` can carry it. */
  mandatory: boolean
  deprecated: boolean
  hidden: boolean
  sensitive: boolean
  positional: boolean
  /** For a query parameter: `a=1&a=2` when true, `a=1,2` when false. OpenAPI's default is true. */
  explode: boolean
  /** Sent when the option is not given (spec R12). */
  sentDefault: Maybe<Scalar | null>
  /** Shown in help only (spec R12). */
  shownDefault: Maybe<unknown>
  choices: Maybe<Scalar[]>
  array: boolean
  fromFile: Maybe<FromFile>
  /** Whether the value is a file: `format: binary`, or a list of them. */
  file: boolean
  schema: OasSchema

  constructor(values: CliFieldValues) {
    this.wireName = values.wireName
    this.wirePath = values.wirePath
    this.group = values.group
    this.location = values.location
    this.name = values.name
    this.named = values.named
    this.short = values.short
    this.description = values.description
    this.required = values.required
    this.mandatory = values.mandatory
    this.deprecated = values.deprecated
    this.hidden = values.hidden
    this.sensitive = values.sensitive
    this.positional = values.positional
    this.explode = values.explode
    this.sentDefault = values.sentDefault
    this.shownDefault = values.shownDefault
    this.choices = values.choices
    this.array = values.array
    this.fromFile = values.fromFile
    this.file = values.file
    this.schema = values.schema
  }
}

/** Arguments for {@link CliFieldName}. */
type CliFieldNameArgs = {
  /** The name on the wire: a parameter's name, or a body property's own name. */
  wire: string
  /** The name an override gives. */
  rename: Maybe<string>
  /** The flag words of the object a nested body property is in: `location`. `nothing` for a parameter and a top-level property. */
  prefix: Maybe<CliWords>
}

/**
 * The name of a field's option. As cf: a wire name splits as a flag, a rename
 * as Forge's names do. A nested body property adds its words to the
 * object's: `--location-lat`.
 */
export class CliFieldName {
  words: CliWords
  /** Whether the name came from a rename, so a clash is an error (spec R15). */
  named: boolean

  constructor({ wire, rename, prefix }: CliFieldNameArgs) {
    const own = rename.valueOr(wire)

    this.words = new CliWords({
      // A `-` is between two words, as a space is.
      text: prefix.map(({ kebab }) => `${kebab}-${own}`).valueOr(own),
      split: rename.isNothing() ? 'flag' : 'forge',
    })
    this.named = !rename.isNothing()
  }
}

/** Arguments for {@link SchemaDocument}. */
type SchemaDocumentArgs = {
  /** A parameter's or a body property's schema, resolved. */
  schema: OasSchema
}

/**
 * What the document says in a field's schema: a parameter's or a body
 * property's. An override wins over each of these.
 */
class SchemaDocument {
  description: Maybe<string>
  deprecated: boolean
  /** Shown in help only (spec R12). `nothing` when the schema has none. */
  shownDefault: Maybe<unknown>

  constructor({ schema }: SchemaDocumentArgs) {
    this.description = schema.description
    this.deprecated = 'deprecated' in schema && schema.deprecated === true
    this.shownDefault = 'default' in schema ? schema.default : nothing
  }
}

/** Arguments for {@link ParameterDocument}. */
type ParameterDocumentArgs = {
  parameter: OasParameter
}

/**
 * What the document says about one parameter: the parameter and its schema.
 * An override wins over each of these.
 */
class ParameterDocument {
  /** The parameter's schema, resolved. */
  schema: OasSchema
  /** A cookie parameter is sent in the query. */
  location: CliLocation
  /** A path parameter is required when the document does not say. */
  required: boolean
  /** The parameter's description, else its schema's. */
  description: Maybe<string>
  deprecated: boolean
  /** OpenAPI's default is true. */
  explode: boolean
  shownDefault: Maybe<unknown>

  constructor({ parameter }: ParameterDocumentArgs) {
    this.schema = parameter.toSchema().resolve()

    const schemaDocument = new SchemaDocument({ schema: this.schema })

    this.location = match(parameter.location)
      .returnType<CliLocation>()
      .with('path', () => 'path')
      .with('header', () => 'header')
      .otherwise(() => 'query')
    this.required = parameter.required ?? parameter.location === 'path'
    this.description = parameter.description.or(schemaDocument.description)
    this.deprecated = parameter.deprecated ?? false
    this.explode = parameter.explode ?? true
    this.shownDefault = schemaDocument.shownDefault
  }
}

/** Arguments for {@link CliParameterField}. */
type CliParameterFieldArgs = {
  parameter: OasParameter
  /** The override for this parameter (spec §4), if any. */
  override: ParameterOverride | undefined
  /** Whether it is the command's subject, a positional unless an override says otherwise (spec R7). */
  subject: boolean
}

/**
 * One parameter. The override from the enrichment wins over what the
 * document says (see {@link ParameterDocument}).
 */
export class CliParameterField extends CliField {
  constructor({ parameter, override = NO_PARAMETER_OVERRIDE, subject }: CliParameterFieldArgs) {
    const document = new ParameterDocument({ parameter })
    const name = new CliFieldName({
      wire: parameter.name,
      rename: override.name,
      prefix: nothing,
    })
    const required = override.required.valueOr(document.required)

    super({
      wireName: parameter.name,
      wirePath: [parameter.name],
      group: nothing,
      location: document.location,
      name: name.words,
      named: name.named,
      short: override.short,
      description: override.description.or(document.description),
      required,
      mandatory: required,
      deprecated: document.deprecated,
      hidden: override.hidden.valueOr(false),
      sensitive: override.sensitive.valueOr(false),
      // As cf: a default fills its path segment without a positional, so a parameter with one is an option.
      positional: override.default.isNothing() && override.positional.valueOr(subject),
      explode: document.explode,
      sentDefault: override.default,
      shownDefault: document.shownDefault,
      choices: override.choices,
      array: override.array.valueOr(false),
      fromFile: override.fromFile,
      file: new ValueShape({ schema: document.schema }).file,
      schema: document.schema,
    })
  }
}

/** Arguments for {@link ValueShape}. */
type ValueShapeArgs = {
  schema: OasSchema | OasRef<'schema'> | CustomValue
}

/**
 * The shape of the value of a schema, for what the CLI asks of it. A list
 * has the shape of its items: a list of files is sent as files.
 */
export class ValueShape {
  /** Whether it is a file: `format: binary`, or a list of them. */
  file: boolean
  /** Whether it can be a positional (spec R17d): a string, a number, or a list of them, as in cf. */
  positional: boolean

  constructor({ schema }: ValueShapeArgs) {
    const resolved = schema.resolve()
    const item = match(resolved)
      .with({ type: 'array' }, ({ items }) => items.resolve())
      .otherwise(() => resolved)

    this.file = match(item)
      .returnType<boolean>()
      .with({ type: 'string', format: { inner: 'binary' } }, () => true)
      .otherwise(() => false)
    this.positional = match(item)
      .returnType<boolean>()
      .with({ type: P.union('string', 'number', 'integer') }, () => true)
      .otherwise(() => false)
  }
}

/** Arguments for {@link CliPropertyField}. */
type CliPropertyFieldArgs = {
  /** The property's own name: `lat`. */
  name: string
  /** The property's path in the body, which ends with its name: `['location', 'lat']` for a nested one (spec R17). */
  path: string[]
  /** The path as one name: `location.lat`. It is the key of the property's override. */
  wire: string
  /** The flag words of the object the property is in, for a nested one: `location`. */
  prefix: Maybe<CliWords>
  /** The property's schema, resolved. */
  schema: OasSchema
  /** Whether the body schema lists the property in `required`. */
  required: boolean
  /** The property's override (spec §4), if any. */
  override: PropertyOverride | undefined
  /** Whether help leaves the option out: the override says so, or that of an object the property is inside. */
  hidden: boolean
}

/**
 * One body property, as a field option (spec R17): a top-level one, or one
 * inside a nested object, whose flag adds its words to the object's
 * (`--location-lat`). The override from the `properties` enrichment wins
 * over what the schema says.
 */
export class CliPropertyField extends CliField {
  constructor(
    { name: own, path, wire, prefix, schema, required, override = NO_PROPERTY_OVERRIDE, hidden }: CliPropertyFieldArgs,
  ) {
    const document = new SchemaDocument({ schema })
    const shape = new ValueShape({ schema })
    const name = new CliFieldName({
      wire: own,
      rename: override.name,
      prefix,
    })
    // Spec R17d, as cf: only a top-level string, number or list of them can be a positional.
    const positional = override.positional.valueOr(false) && path.length === 1 && shape.positional

    super({
      wireName: wire,
      wirePath: path,
      group: prefix.map(({ kebab }) => kebab),
      location: 'body',
      name: name.words,
      named: name.named,
      short: override.short,
      description: override.description.or(document.description),
      required: override.required.valueOr(required),
      mandatory: false,
      deprecated: document.deprecated,
      hidden,
      sensitive: override.sensitive.valueOr(false),
      positional,
      explode: true,
      sentDefault: override.default,
      shownDefault: document.shownDefault,
      choices: override.choices,
      array: false,
      fromFile: override.fromFile,
      file: shape.file,
      schema,
    })
  }
}
