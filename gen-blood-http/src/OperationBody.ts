import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import { toBloodJsonType } from '@skmtc/gen-blood-json'
import { BloodAttribute, BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BODY_PARAMETER, CONTENT_TYPE_PARAMETER } from './base.ts'

/** The media type that Blood sends for a body when the function names none. */
const DEFAULT_MEDIA_TYPE = /^application\/json\s*(;|$)/i

type OperationBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
}

/**
 * The arguments of a function for the request body of its operation:
 *
 * - `application/json`: `body`, with the type of its schema;
 * - other JSON, such as `application/merge-patch+json`: the same, and
 *   `content_type`, because Blood sends `application/json` by default;
 * - anything else, such as a form or an image: `body` as bytes, and
 *   `content_type`, which holds the boundary of a multipart form too;
 * - no body: none.
 */
export class OperationBody {
  contentType: Maybe<ContentTypeArgument>
  body: Maybe<BodyArgument>

  constructor({ context, destinationPath, operation }: OperationBodyArgs) {
    const schema = operation.toRequestBodySchema()

    // The media type of a JSON body, or each one that the document has.
    this.contentType = schema.isNothing()
      ? operation.requestBody
        .map((body) => new ContentTypeArgument(Object.keys(body.resolve().content)))
      : operation.toRequestBody(({ contentType }) =>
        DEFAULT_MEDIA_TYPE.test(contentType) ? nothing : new ContentTypeArgument([contentType])
      )

    this.body = operation.requestBody
      .map(() => new BodyArgument({ context, destinationPath, schema }))
  }
}

/** The argument for the media type of a body: the header `Content-Type`. */
export class ContentTypeArgument {
  parameter: BloodNamedArgument
  binding: BloodNamedArgument
  /** The media types that the document has for the body. */
  mediaTypes: string[]

  constructor(mediaTypes: string[]) {
    this.mediaTypes = mediaTypes
    this.parameter = new BloodNamedArgument({ name: CONTENT_TYPE_PARAMETER, value: 'str' })
    this.binding = new BloodNamedArgument({
      name: CONTENT_TYPE_PARAMETER,
      value: '"Content-Type"',
    })
  }
}

type BodyArgumentArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of a JSON body. With none, the body is bytes. */
  schema: Maybe<OasRef<'schema'>>
}

/**
 * The argument for the body.
 *
 * Blood writes an absent JSON body as `null`, which is not an absent body.
 * So the caller must give a body, also where the document says that it is
 * optional.
 */
export class BodyArgument {
  parameter: BloodNamedArgument
  attribute: BloodAttribute

  constructor({ context, destinationPath, schema }: BodyArgumentArgs) {
    this.attribute = new BloodAttribute({
      name: schema.isNothing() ? 'http.raw_body' : 'http.body',
      arguments: [BODY_PARAMETER],
    })

    this.parameter = new BloodNamedArgument({
      name: BODY_PARAMETER,
      value: schema
        .map((ref) =>
          toBloodJsonType({
            context,
            destinationPath,
            schema: ref.origin === 'root' ? ref.resolve() : ref,
            required: true,
          })
        )
        .valueOr('[u8]'),
    })
  }
}
