import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasRequestBody } from '@skmtc/core/OasRequestBody'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { type BodyMedia, BodyMediaTypes } from '@skmtc/gen-sdk'
import { match, P } from 'ts-pattern'
import { BodyProperties, type BodyProperty } from './BodyShape.ts'
import { CliPropertyField } from './CliField.ts'
import { type LeafConstraint, toLeafConstraints } from './LeafConstraints.ts'
import { type CliContainer, type FieldsPart, toOptionSchema, toPropertyFields } from './PropertyFields.ts'
import type { PropertyOverride } from './enrichments.ts'

/** What the CLI builds from a body's default media type. */
type BodyContent = {
  /**
   * The schema of the default media type, which the parser makes a model,
   * for the body check (spec R36). `nothing` for a raw body or none.
   */
  schema: Maybe<OasRef<'schema'>>
  fields: CliPropertyField[]
  containers: CliContainer[]
  /** The multipart form a raw body can also be sent as, with its parts as field options (spec R19a). */
  parts: CliRawParts | undefined
}

/** Arguments for {@link toSchemaBodyContent} and {@link toRawBodyContent}. */
type BodyContentArgs = {
  requestBody: OasRequestBody
  /** The default media type. */
  media: BodyMedia
  mediaTypes: BodyMedia[]
  /** The names of the operation's parameters: a property with one of them has no option (R18). */
  parameterNames: Set<string>
  overrides: Record<string, PropertyOverride>
}

/** The field options of a body, and the containers they are in. */
type BodyOptions = Pick<FieldsPart, 'fields' | 'containers'>

/** Arguments for {@link toBodyFields}. */
type BodyFieldOptionsArgs = {
  /** The body schema of the default media type, resolved. */
  schema: OasSchema
  parameterNames: Set<string>
  overrides: Record<string, PropertyOverride>
  /** Whether an object property gets an option for each property inside it. */
  flatten: boolean
}

/**
 * The field options of a body schema (spec R17). Spec R18, as cf: a property
 * with the name of a parameter has no option; it is set with `--body`.
 *
 * Spec R17a: in a union body, each option conflicts and needs by the members
 * that have its whole path. The first pass finds the options; the second
 * gives each what its members say.
 */
const toBodyFields = ({
  schema,
  parameterNames,
  overrides,
  flatten
}: BodyFieldOptionsArgs): BodyOptions => {
  const shape = new BodyProperties({ schema })
  const properties = shape.properties.filter(({ name }) => !parameterNames.has(name))
  const toParts = (constraints: Record<string, LeafConstraint>): FieldsPart[] =>
    properties.map(
      ({ name, versions, required, conflicts, implies, choices }) =>
        toPropertyFields({
          name,
          path: [name],
          prefix: undefined,
          versions,
          required,
          overrides,
          conflicts,
          implies,
          choices,
          constraints,
          flatten
        })
    )
  const first = toParts({})
  const parts = shape.union
    ? toParts(
        toLeafConstraints({
          leaves: first.flatMap(({ leaves }) => leaves),
          distinct: shape.distinct,
          properties: shape.properties,
          depth: 0
        })
      )
    : first

  return {
    fields: parts.flatMap(({ fields }) => fields),
    containers: parts.flatMap(({ containers }) => containers)
  }
}

/** A JSON, form or multipart body: its schema, and the field options of its properties. */
const toSchemaBodyContent = ({
  requestBody,
  media,
  parameterNames,
  overrides
}: BodyContentArgs): BodyContent => {
  const schema = requestBody.toSchema(media.mediaType)
  const options = schema
    .map(ref =>
      toBodyFields({
        schema: ref.resolve(),
        parameterNames,
        overrides,
        // Spec R19, as cf: a multipart part is not flattened.
        flatten: media.kind !== 'multipart'
      })
    )
    .valueOr({ fields: [], containers: [] })

  return { schema, ...options, parts: undefined }
}

/** The multipart form a raw body can also be sent as (spec R19a). */
export type CliRawParts = {
  /** The form's media type: `multipart/form-data`. */
  mediaType: string
  /** The part that takes `--body`: the one whose schema is the raw body's. */
  payload: string
}

/** Arguments for {@link RawForm}. */
type RawFormArgs = Omit<BodyContentArgs, 'parameterNames' | 'overrides'>

/**
 * As cf (`kv keys put --metadata`): the `multipart/form-data` form that a raw
 * body can also be sent as, when the form has the raw body's schema as one
 * part (the same `$ref`). That part is the payload, which `--body` gives.
 */
class RawForm {
  /** `undefined` when the operation takes no such form. */
  parts: CliRawParts | undefined
  /** The form's other parts. None when there is no such form. */
  others: BodyProperty[]

  constructor({ requestBody, media, mediaTypes }: RawFormArgs) {
    const multipart = mediaTypes.find(({ kind }) => kind === 'multipart')
    const rawSchema = requestBody.toSchema(media.mediaType)
    const form: Maybe<OasRef<'schema'>> =
      multipart === undefined ? nothing : requestBody.toSchema(multipart.mediaType)
    const properties = form
      .map(ref =>
        match(ref.resolve())
          .returnType<BodyProperty[]>()
          .with({ type: 'object' }, ({ properties }) => Object.entries(properties))
          .otherwise(() => [])
      )
      .valueOr([])
    const payload = properties.find(([, schema]) =>
      rawSchema.map(raw => schema.isRef() && schema.$ref === raw.$ref).valueOr(false)
    )?.[0]

    this.parts =
      multipart === undefined || payload === undefined
        ? undefined
        : { mediaType: multipart.mediaType, payload }
    this.others = this.parts === undefined ? [] : properties.filter(([name]) => name !== payload)
  }
}

/**
 * A raw body: `--body` takes a file or stdin, and there is no schema to check.
 * The other parts of its {@link RawForm} are field options. Given with one of
 * them, `--body` is the payload part, and the CLI sends the form (spec R19a).
 */
const toRawBodyContent = ({
  requestBody,
  media,
  mediaTypes,
  parameterNames,
  overrides
}: BodyContentArgs): BodyContent => {
  const form = new RawForm({ requestBody, media, mediaTypes })
  const fields = form.others.flatMap(([name, schema]) => {
    const option = parameterNames.has(name)
      ? undefined
      : toOptionSchema({
          name,
          schema,
          override: overrides[name],
          multipartPart: false
        })

    // A part is text, so any value goes: JSON or text, as cf's `resolveFileToken` reads it.
    return match(option)
      .returnType<CliPropertyField[]>()
      .with(P.union(undefined, { type: 'custom' }), () => [])
      .otherwise(resolved => [
        new CliPropertyField({
          name,
          path: [name],
          prefix: undefined,
          schema: resolved,
          required: false,
          override: overrides[name],
          hidden: overrides[name]?.hidden.valueOr(false) ?? false,
          conflicts: [],
          implies: [],
          choices: nothing
        })
      ])
  })

  return { schema: nothing, fields, containers: [], parts: form.parts }
}

/** Arguments for {@link toBodyContent}. */
type BodyContentChoiceArgs = Omit<BodyContentArgs, 'requestBody' | 'media'> & {
  /** `nothing` for an operation with no body. */
  requestBody: Maybe<OasRequestBody>
  /** The default media type, or `undefined` when the CLI can build none. */
  media: BodyMedia | undefined
}

/** Selects what the CLI builds from the default media type, once: a schema, a raw body, or nothing. */
const toBodyContent = ({ requestBody, media, ...rest }: BodyContentChoiceArgs): BodyContent =>
  requestBody
    .map(body =>
      match(media)
        .returnType<BodyContent>()
        .with({ kind: 'raw' }, raw => toRawBodyContent({ ...rest, requestBody: body, media: raw }))
        .with(P.nonNullable, sent => toSchemaBodyContent({ ...rest, requestBody: body, media: sent }))
        // A body with no media type the CLI can build.
        .otherwise(() => NO_CONTENT)
    )
    // An operation with no body.
    .valueOr(NO_CONTENT)

/** What the CLI builds for an operation with no body, or with none it can build. */
const NO_CONTENT: BodyContent = { schema: nothing, fields: [], containers: [], parts: undefined }

/** Arguments for {@link CliRequestBody}. */
type CliRequestBodyArgs = {
  operation: OasOperation
  /** Overrides by property name, from the `properties` enrichment. */
  overrides: Record<string, PropertyOverride>
}

/**
 * The request body of an operation, as the CLI takes it (spec R16 to R20).
 * The media types are the SDK's (`BodyMediaTypes` of `@skmtc/gen-sdk`): the
 * SDK encodes the body. The default one is the first JSON type, else the
 * first, and it decides what the CLI builds ({@link toBodyContent}).
 * Field options come from its schema when it is an object with properties,
 * without `readOnly` ones (R17). Pure.
 */
export class CliRequestBody {
  /** Whether the operation has a body at all. */
  present: boolean
  /**
   * The media types the command can send (spec R20): the default one, each
   * other that is built from the same input, and `raw`.
   */
  mediaTypes: BodyMedia[]
  defaultMediaType: BodyMedia | undefined
  /**
   * The raw media type next to a default one that is not raw: with it in
   * `--content-type`, `--body` is a file, sent as it is. `undefined` when the
   * body has none, or when the default type is raw itself.
   */
  raw: BodyMedia | undefined
  required: boolean
  description: Maybe<string>
  fields: CliPropertyField[]
  /** Each object or union that is flattened (spec R17, R17b). The enrichment defaults read the name that the document gives each. */
  containers: CliContainer[]
  /** The multipart form a raw body can also be sent as, with its parts as field options (spec R19a). */
  parts: CliRawParts | undefined
  /** The schema of the default media type, for the body check (spec R36). `nothing` for a raw body or none. */
  schema: Maybe<OasRef<'schema'>>

  constructor({ operation, overrides }: CliRequestBodyArgs) {
    const media = new BodyMediaTypes({ operation })
    const content = toBodyContent({
      requestBody: media.requestBody,
      media: media.sent,
      mediaTypes: media.mediaTypes,
      parameterNames: new Set(
        operation.toParams(['path', 'query', 'header']).map(({ name }) => name)
      ),
      overrides
    })

    this.present = !media.requestBody.isNothing()
    const rawDefault = media.sent?.kind === 'raw'

    this.raw = media.raw
    this.mediaTypes = media.mediaTypes.filter(
      type => type === media.raw || (type.kind === 'raw') === rawDefault
    )
    this.defaultMediaType = media.sent
    this.required = media.requestBody.map(({ required }) => required === true).valueOr(false)
    this.description = media.requestBody.map(({ description }) => description)
    this.schema = content.schema
    this.fields = content.fields
    this.containers = content.containers
    this.parts = content.parts
  }
}
