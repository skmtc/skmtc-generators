import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasRequestBody } from '@skmtc/core/OasRequestBody'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { OasString } from '@skmtc/core/OasString'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import { match, P } from 'ts-pattern'

/** How the SDK encodes a body of one media type. */
export type BodyKind = 'json' | 'form' | 'multipart' | 'raw'

/** One media type of a body, and how the SDK encodes it. */
export type BodyMedia = {
  mediaType: string
  kind: BodyKind
}

/** The kind of one media type, or `undefined` when the SDK cannot encode it. */
const toBodyKind = (mediaType: string): BodyKind | undefined =>
  match(mediaType.toLowerCase())
    .returnType<BodyKind | undefined>()
    .with(P.when((type) => /^application\/(.+\+)?json$/.test(type)), () => 'json')
    .with('application/x-www-form-urlencoded', () => 'form')
    .with('multipart/form-data', () => 'multipart')
    .with('application/octet-stream', P.string.startsWith('text/'), () => 'raw')
    .otherwise(() => undefined)

/** Arguments for {@link BodyMediaTypes} and {@link OperationBody}. */
type OperationBodyArgs = {
  operation: OasOperation
}

/**
 * The media types of an operation's body that the SDK can encode, in
 * declared order. It reads the names of the media types and no schema, so
 * an entry can ask it which operations it supports.
 */
export class BodyMediaTypes {
  /** `nothing` when the operation has no body. */
  requestBody: Maybe<OasRequestBody>
  mediaTypes: BodyMedia[]
  /** The media type the SDK sends: the first JSON type, else the first. `undefined` when there is none. */
  sent: BodyMedia | undefined
  /**
   * The raw media type that the SDK sends bytes as, when `sent` is not raw
   * and the body has one. `undefined` otherwise.
   */
  raw: BodyMedia | undefined
  /** Whether the SDK can send the operation: it has no body, or its body has a media type the SDK can encode. */
  supported: boolean

  constructor({ operation }: OperationBodyArgs) {
    this.requestBody = operation.requestBody.map((body) => body.resolve())
    this.mediaTypes = this.requestBody
      .map(({ content }) => Object.keys(content))
      .valueOr([])
      .flatMap((mediaType) => {
        const kind = toBodyKind(mediaType)

        return kind === undefined ? [] : [{ mediaType, kind }]
      })
    this.sent = this.mediaTypes.find(({ kind }) => kind === 'json') ?? this.mediaTypes.at(0)
    this.raw = this.sent?.kind === 'raw' ? undefined : this.mediaTypes.find(({ kind }) => kind === 'raw')
    this.supported = this.requestBody.isNothing() || this.sent !== undefined
  }
}

/** The schema of a body: the document's, or one of the three that stand in where the document gives none. */
export type BodySchema = OasSchema | OasRef<'schema'>

/**
 * The body that the SDK sends for an operation. A body can have several
 * media types, and the SDK sends the first JSON type, else the first type it
 * can encode. When the body has a raw type as well, a caller can give bytes
 * in place of the value, and the SDK sends them as the raw type. A caller
 * that wants any other type replaces `body` in the request it gets, with one
 * of the base file's body functions.
 */
export class OperationBody {
  /** The media type the SDK sends. `undefined` when the operation has no body. */
  media: BodyMedia | undefined
  /**
   * The raw media type that the SDK sends bytes as, when `media` is not raw
   * and the body has one. `undefined` otherwise.
   */
  raw: BodyMedia | undefined
  required: boolean
  /**
   * The schema of `media`. `undefined` only when the operation has no body.
   * An `application/octet-stream` body is bytes, whatever the document says.
   * Where the document gives no schema, a text body is bytes, a JSON body is
   * any value, and a form is an object of any values.
   */
  schema: BodySchema | undefined

  constructor({ operation }: OperationBodyArgs) {
    const { requestBody, sent, raw } = new BodyMediaTypes({ operation })
    // The three schemas that stand in for one the document does not give.
    // No document has them, so each field is written here.
    const anyValue = new OasUnknown({ title: nothing, description: nothing, example: nothing })
    const bytes = new OasString({
      title: nothing,
      description: nothing,
      format: new Present('binary'),
      default: nothing,
      pattern: nothing,
      enums: nothing,
      maxLength: nothing,
      minLength: nothing,
      example: nothing,
    })
    const anyObject = new OasObject({
      title: nothing,
      description: nothing,
      externalDocs: nothing,
      default: nothing,
      additionalProperties: new Present(anyValue),
      maxProperties: nothing,
      minProperties: nothing,
      enums: nothing,
      example: nothing,
    })
    // The parser makes the schema of a body a model. One that is an array or
    // a scalar is a model only for that (`origin: 'root'`), and the SDK writes
    // its type in place.
    const given: Maybe<BodySchema> = sent === undefined ? nothing : requestBody
      .map((body) => body.toSchema(sent.mediaType))
      .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)

    this.media = sent
    this.raw = raw
    this.required = requestBody.map(({ required }) => required === true).valueOr(false)
    this.schema = match(sent)
      .returnType<BodySchema | undefined>()
      .with(undefined, () => undefined)
      .with(
        { kind: 'raw', mediaType: P.when((type) => type.toLowerCase() === 'application/octet-stream') },
        () => bytes,
      )
      .with({ kind: 'raw' }, () => given.valueOr(bytes))
      .with({ kind: 'json' }, () => given.valueOr(anyValue))
      .otherwise(() => given.valueOr(anyObject))
  }
}
