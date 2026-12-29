import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe, Nothing, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toBloodJsonType } from '@skmtc/gen-blood-json'
import { BloodAttribute, BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BODY_PARAMETER, CONTENT_TYPE_PARAMETER } from './base.ts'

type OperationBodyArgs = {
  context: GenerateContextType
  destinationPath: string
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
  contentType: Maybe<ContentTypeArgument> = nothing
  body: Maybe<BodyArgument> = nothing

  constructor({ context, destinationPath, operation }: OperationBodyArgs) {
    const requestBody = operation.requestBody?.resolve()

    if (requestBody === undefined) {
      return
    }

    const json = requestBody.toJsonContent()

    if (json?.schema === undefined) {
      this.contentType = new Present(new ContentTypeArgument(Object.keys(requestBody.content)))
    } else if (!/^application\/json\s*(;|$)/i.test(json.contentType)) {
      this.contentType = new Present(new ContentTypeArgument([json.contentType]))
    }

    this.body = new Present(
      new BodyArgument({ context, destinationPath, schema: Maybe.fromUndefined(json?.schema) }),
    )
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
  destinationPath: string
  /** The schema of a JSON body. With none, the body is bytes. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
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
      name: Nothing.is(schema) ? 'http.raw_body' : 'http.body',
      arguments: [BODY_PARAMETER],
    })

    this.parameter = new BloodNamedArgument({
      name: BODY_PARAMETER,
      value: schema
        .map((json) => toBloodJsonType({ context, destinationPath, schema: json, required: true }))
        .valueOr('[u8]'),
    })
  }
}
