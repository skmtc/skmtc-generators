import type { CustomValue } from '@skmtc/core/CustomValue'
import { List } from '@skmtc/core/List'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasRequestBody } from '@skmtc/core/OasRequestBody'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { type BodyMedia, BodyMediaTypes } from '@skmtc/gen-sdk'
import { match } from 'ts-pattern'
import type { CliPropertyField } from './CliField.ts'
import type { CliOption } from './CliOption.ts'
import { type CliContainer, PropertyOptions } from './PropertyFields.ts'
import type { PropertyOverride } from './enrichments.ts'

/** One property of a body schema: its name and its schema. */
type BodyProperty = [string, OasSchema | OasRef<'schema'> | CustomValue]

/** What the CLI builds from a body's default media type. */
type BodyContent = {
  /**
   * The schema of the default media type, which the parser makes a model,
   * for the body check (spec R36). `nothing` for a raw body or none.
   */
  schema: Maybe<OasRef<'schema'>>
  /** The options of each property of the body, as the command writes them. */
  properties: PropertyOptions[]
  /** The multipart form a raw body can also be sent as, with its parts as field options (spec R19a). `nothing` when there is no such form. */
  parts: Maybe<CliRawParts>
}

/** Arguments for {@link SchemaBodyContent} and {@link RawBodyContent}. */
type BodyContentArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  requestBody: OasRequestBody
  /** The default media type. */
  media: BodyMedia
  mediaTypes: BodyMedia[]
  /** The names of the operation's parameters: a property with one of them has no option (R18). */
  parameterNames: Set<string>
  overrides: Record<string, PropertyOverride>
}

/**
 * A JSON, form or multipart body: its schema, and the options of its
 * properties (spec R17). A body that is not an object, such as a union or an
 * array, has none: it takes `--body` only. Spec R18: a property with the
 * name of a parameter has no option; it is set with `--body`.
 */
class SchemaBodyContent {
  schema: Maybe<OasRef<'schema'>>
  properties: PropertyOptions[]
  parts = nothing

  constructor({ context, destinationPath, requestBody, media, parameterNames, overrides }: BodyContentArgs) {
    this.schema = requestBody.toSchema(media.mediaType)

    const object = this.schema.map((ref) =>
      match(ref.resolve())
        .with({ type: 'object' }, (found) => Maybe.fromUndefined(found))
        .otherwise(() => nothing)
    )
    const required: readonly string[] = object.map((found) => found.required).valueOr([])
    // Spec R19: a multipart part is not flattened.
    const flatten = media.kind !== 'multipart'

    this.properties = object
      .map((found): BodyProperty[] => Object.entries(found.properties))
      .valueOr([])
      .filter(([name]) => !parameterNames.has(name))
      .map(([name, property]) =>
        new PropertyOptions({
          context,
          destinationPath,
          name,
          path: [name],
          prefix: nothing,
          schema: property,
          required: required.includes(name),
          wire: name,
          overrides,
          flatten,
          fileParts: !flatten,
        })
      )
  }
}

/** The multipart form a raw body can also be sent as (spec R19a). */
export type CliRawParts = {
  /** The form's media type: `multipart/form-data`. */
  mediaType: string
  /** The part that takes `--body`: the one whose schema is the raw body's. */
  payload: string
}

/** Arguments for {@link RawForm}. */
type RawFormArgs = Omit<BodyContentArgs, 'context' | 'destinationPath' | 'parameterNames' | 'overrides'>

/**
 * As cf (`kv keys put --metadata`): the `multipart/form-data` form that a raw
 * body can also be sent as, when the form has the raw body's schema as one
 * part (the same `$ref`). That part is the payload, which `--body` gives.
 */
class RawForm {
  /** `nothing` when the operation takes no such form. */
  parts: Maybe<CliRawParts>
  /** The form's other parts. None when there is no such form. */
  others: BodyProperty[]

  constructor({ requestBody, media, mediaTypes }: RawFormArgs) {
    const multipart = Maybe.fromUndefined(mediaTypes.find(({ kind }) => kind === 'multipart'))
    const rawSchema = requestBody.toSchema(media.mediaType)
    const form = multipart.map(({ mediaType }) => requestBody.toSchema(mediaType))
    const properties = form
      .map((ref) =>
        match(ref.resolve())
          .returnType<BodyProperty[]>()
          .with({ type: 'object' }, ({ properties }) => Object.entries(properties))
          .otherwise(() => [])
      )
      .valueOr([])
    const payload = Maybe.fromUndefined(
      properties.find(([, schema]) =>
        rawSchema.map((raw) => schema.isRef() && schema.$ref === raw.$ref).valueOr(false)
      ),
    ).map(([name]) => name)

    this.parts = multipart.map(({ mediaType }) => payload.map((name): CliRawParts => ({ mediaType, payload: name })))
    this.others = this.parts
      .map(({ payload: part }) => properties.filter(([name]) => name !== part))
      .valueOr([])
  }
}

/**
 * A raw body: `--body` takes a file or stdin, and there is no schema to check.
 * The other parts of its {@link RawForm} are field options. Given with one of
 * them, `--body` is the payload part, and the CLI sends the form (spec R19a).
 */
class RawBodyContent {
  schema = nothing
  properties: PropertyOptions[]
  parts: Maybe<CliRawParts>

  constructor(
    { context, destinationPath, requestBody, media, mediaTypes, parameterNames, overrides }: BodyContentArgs,
  ) {
    const form = new RawForm({ requestBody, media, mediaTypes })

    this.parts = form.parts
    // A part is text, so any value goes: JSON or text, as cf's `resolveFileToken` reads it.
    this.properties = form.others
      .filter(([name]) => !parameterNames.has(name))
      .map(([name, schema]) =>
        new PropertyOptions({
          context,
          destinationPath,
          name,
          path: [name],
          wire: name,
          prefix: nothing,
          schema,
          required: false,
          overrides,
          flatten: false,
          fileParts: false,
        })
      )
  }
}

/** What the CLI builds for an operation with no body, or with none it can build. */
const NO_CONTENT: BodyContent = { schema: nothing, properties: [], parts: nothing }

/** Arguments for {@link CliRequestBody}. */
type CliRequestBodyArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  operation: OasOperation
  /** Overrides by property name, from the `properties` enrichment. */
  overrides: Record<string, PropertyOverride>
}

/**
 * The request body of an operation, as the CLI takes it (spec R16 to R20).
 * The media types are the SDK's (`BodyMediaTypes` of `@skmtc/gen-sdk`): the
 * SDK encodes the body. The default one is the first JSON type, else the
 * first, and it decides what the CLI builds: a schema body, a raw body, or
 * nothing.
 * Field options come from its schema when it is an object with properties,
 * without `readOnly` ones (R17). It holds the producers of those options:
 * the command writes them, and the other parts of the command read their
 * fields.
 */
export class CliRequestBody {
  /** Whether the operation has a body at all. */
  present: boolean
  /**
   * The media types the command can send (spec R20): the default one, each
   * other that is built from the same input, and `raw`.
   */
  mediaTypes: BodyMedia[]
  /** `nothing` when the operation has no body that the CLI can build. */
  defaultMediaType: Maybe<BodyMedia>
  /**
   * The raw media type next to a default one that is not raw: with it in
   * `--content-type`, `--body` is a file, sent as it is. `nothing` when the
   * body has none, or when the default type is raw itself.
   */
  raw: Maybe<BodyMedia>
  required: boolean
  description: Maybe<string>
  /** The options of each property of the body, in the order of the document. */
  properties: PropertyOptions[]
  /** Those options as the command writes them: one line for each. */
  fieldOptions: List<PropertyOptions>
  /** The field of each of those options, and of each positional of the body. */
  fields: CliPropertyField[]
  /** Those options, in the order that the command has them. */
  options: CliOption[]
  /** Each object or union that is flattened (spec R17, R17b). The enrichment defaults read the name that the document gives each. */
  containers: CliContainer[]
  /** The multipart form a raw body can also be sent as, with its parts as field options (spec R19a). `nothing` when there is no such form. */
  parts: Maybe<CliRawParts>
  /** The schema of the default media type, for the body check (spec R36). `nothing` for a raw body or none. */
  schema: Maybe<OasRef<'schema'>>

  constructor({ context, destinationPath, operation, overrides }: CliRequestBodyArgs) {
    const media = new BodyMediaTypes({ operation })
    const rest = {
      context,
      destinationPath,
      mediaTypes: media.mediaTypes,
      parameterNames: new Set(operation.toParams(['path', 'query', 'header']).map(({ name }) => name)),
      overrides,
    }
    // What the default media type gives, once. An operation with no body gives nothing.
    const content = media.requestBody
      .map((requestBody) =>
        media.sent.map((sent) =>
          match(sent)
            .returnType<BodyContent>()
            .with({ kind: 'raw' }, (raw) => new RawBodyContent({ ...rest, requestBody, media: raw }))
            .otherwise((schema) => new SchemaBodyContent({ ...rest, requestBody, media: schema }))
        )
      )
      // No body, or a body with no media type the CLI can build.
      .valueOr(NO_CONTENT)

    this.present = !media.requestBody.isNothing()
    const rawDefault = media.sent.map(({ kind }) => kind === 'raw').valueOr(false)

    this.raw = media.raw
    this.mediaTypes = media.mediaTypes.filter(
      (type) => media.raw.map((raw) => raw === type).valueOr(false) || (type.kind === 'raw') === rawDefault,
    )
    this.defaultMediaType = media.sent
    this.required = media.requestBody.map(({ required }) => required === true).valueOr(false)
    this.description = media.requestBody.map(({ description }) => description)
    this.schema = content.schema
    this.properties = content.properties
    this.fieldOptions = new List(content.properties, '\n  ')
    this.fields = content.properties.flatMap(({ fields }) => fields)
    this.options = content.properties.flatMap(({ options }) => options)
    this.containers = content.properties.flatMap(({ containers }) => containers)
    this.parts = content.parts
  }
}
