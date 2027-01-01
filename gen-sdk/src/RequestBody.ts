import { List } from '@skmtc/core/List'
import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { BODY_VALUE, LIB_REQUEST } from './base.ts'
import type { BodyMedia } from './OperationBody.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link RequestBody}. */
type RequestBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  media: BodyMedia
  /** The raw media type that bytes are sent as, when the body has one next to `media`. */
  raw: BodyMedia | undefined
}

/**
 * `body: jsonBody(args.body)`: the body, encoded by the base file's
 * function for its kind. When the body has a raw media type as well, bytes
 * are sent as that type:
 * `body: args.body instanceof Blob ? rawBody(args.body, 'text/javascript') : jsonBody(args.body)`.
 */
export class RequestBody extends TsSnippet {
  value: BodyCall | BytesOrValue

  constructor({ context, destinationPath, media, raw }: RequestBodyArgs) {
    super({ context })

    const value = new BodyCall({ context, destinationPath, media })

    this.value = Maybe.fromUndefined(raw)
      .map((bytes): BodyCall | BytesOrValue =>
        new BytesOrValue({ context, bytes: new BodyCall({ context, destinationPath, media: bytes }), value })
      )
      .valueOr(value)
  }

  override toString(): string {
    return `body: ${this.value}`
  }
}

/** Arguments for {@link BodyCall}. */
type BodyCallArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  media: BodyMedia
}

/**
 * `jsonBody(args.body)`: the body, given to the base file's function for
 * the kind of its media type. The media type is the second argument when
 * that function does not know it: for a raw body, and for a JSON body that
 * is not `application/json`.
 */
class BodyCall extends TsSnippet {
  /** The base file's function for the body's kind. */
  encoder: 'jsonBody' | 'formBody' | 'multipartBody' | 'rawBody'
  /** The body, and the media type when the function takes it. */
  arguments: List<string>

  constructor({ context, destinationPath, media }: BodyCallArgs) {
    super({ context })

    this.encoder = match(media.kind)
      .returnType<BodyCall['encoder']>()
      .with('json', () => 'jsonBody')
      .with('form', () => 'formBody')
      .with('multipart', () => 'multipartBody')
      .with('raw', () => 'rawBody')
      .exhaustive()

    const mediaType = match(media)
      .returnType<Maybe<string>>()
      .with({ kind: 'json', mediaType: 'application/json' }, () => nothing)
      .with({ kind: 'json' }, { kind: 'raw' }, ({ mediaType }) => new Present(toStringLiteral(mediaType)))
      .otherwise(() => nothing)

    this.arguments = new List([BODY_VALUE, mediaType])

    this.register({ imports: { [LIB_REQUEST]: [this.encoder] }, destinationPath })
  }

  override toString(): string {
    return `${this.encoder}(${this.arguments})`
  }
}

/** Arguments for {@link BytesOrValue}. */
type BytesOrValueArgs = {
  context: GenerateContextType
  /** The body as bytes, sent as its raw media type. */
  bytes: BodyCall
  /** The body as a value, sent as its own media type. */
  value: BodyCall
}

/**
 * `args.body instanceof Blob ? rawBody(args.body, 'text/javascript') : jsonBody(args.body)`:
 * a body that a caller gives as a value, or as bytes in its place.
 */
class BytesOrValue extends TsSnippet {
  bytes: BodyCall
  value: BodyCall

  constructor({ context, bytes, value }: BytesOrValueArgs) {
    super({ context })

    this.bytes = bytes
    this.value = value
  }

  override toString(): string {
    return `${BODY_VALUE} instanceof Blob ? ${this.bytes} : ${this.value}`
  }
}
