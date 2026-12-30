import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { type RubyDataValue, toRubyDataValue } from '@skmtc/gen-ruby-data'
import {
  RubyArguments,
  RubyCall,
  RubyKeywordArgument,
} from '@skmtc/lang-ruby/RubyArguments'
import {
  RubyInlineArguments,
  RubyInstanceVariable,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyHash, RubyPair } from '@skmtc/lang-ruby/RubyHash'
import { RubyPathTemplate } from '@skmtc/lang-ruby/RubyPathTemplate'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubySymbol } from '@skmtc/lang-ruby/RubySymbol'
import { toStringLiteral } from '@skmtc/lang-ruby/toStringLiteral'
import { BODY } from './base.ts'
import type { OperationParameters, Parameter } from './OperationParameters.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RequestBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  required: boolean
  description: Maybe<string>
  /** The media type that the body is sent as: `application/json`. */
  contentType: string
}

/**
 * The body of a request: the keyword `body` of the method. It renders
 * its YARD type, which gen-ruby-data writes for the schema:
 * `Models::NewPet`.
 *
 * `value.encode` is the JSON value that the request sends:
 * `body.as_json`.
 */
export class RequestBody extends RubySnippet {
  name = 'body'
  required: boolean
  description: Maybe<string>
  value: RubyDataValue
  /** The argument of the call that sends the body: `body: body.as_json`. */
  argument: RubyKeywordArgument
  /** The argument that names a media type other than the client's own. */
  contentType: Maybe<RubyKeywordArgument>

  constructor(
    { context, destinationPath, schema, required, description, contentType }:
      RequestBodyArgs,
  ) {
    super({ context })

    this.required = required
    this.description = description

    this.value = toRubyDataValue({
      context,
      destinationPath,
      schema,
      required,
      subject: BODY,
    })

    this.argument = new RubyKeywordArgument({
      name: 'body',
      value: this.value.encode,
    })

    // The client sends `application/json` when a method names no type.
    this.contentType = contentType === 'application/json'
      ? nothing
      : new Present(
        new RubyKeywordArgument({
          name: 'content_type',
          value: new ContentType(contentType),
        }),
      )
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The media type of a body, as a Ruby string: `"application/merge-patch+json"`. */
class ContentType {
  mediaType: string

  constructor(mediaType: string) {
    this.mediaType = mediaType
  }

  toString(): string {
    return toStringLiteral(this.mediaType)
  }
}

type RequestCallArgs = {
  operation: OasOperation
  parameters: OperationParameters
  body: Maybe<RequestBody>
}

/**
 * The call that sends the request of an operation:
 *
 * ```ruby
 * @client.request(
 *   method: :get,
 *   path: "pets/#{escape(pet_id)}",
 *   query: {
 *     "limit" => limit
 *   }
 * )
 * ```
 *
 * The method and the path are always there. The query, the headers and
 * the body are there when the operation has them.
 */
export class RequestCall {
  call: RubySend

  constructor({ operation, parameters, body }: RequestCallArgs) {
    this.call = new RubySend({
      subject: new RubyInstanceVariable('client'),
      method: 'request',
      arguments: new Present(new RubyArguments([
        new RubyKeywordArgument({
          name: 'method',
          value: new RubySymbol(operation.method),
        }),
        new RubyKeywordArgument({
          name: 'path',
          value: new RubyPathTemplate({
            path: operation.path,
            values: new Map(
              parameters.path.map((
                parameter,
              ) => [parameter.key, new PathValue(parameter)]),
            ),
          }),
        }),
        new SentValues({ name: 'query', parameters: parameters.query }).argument,
        new SentValues({ name: 'headers', parameters: parameters.header }).argument,
        body.map(({ argument }) => argument),
        body.map(({ contentType }) => contentType),
      ])),
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

/**
 * The value of a path parameter in the path: `escape(pet_id)`. The
 * hand-written `escape` of a service writes the text of the value, and
 * stops a value that would change the path.
 */
class PathValue {
  call: RubyCall

  constructor(parameter: Parameter) {
    this.call = new RubyCall({
      name: 'escape',
      arguments: new RubyInlineArguments([parameter.value.encode]),
    })
  }

  toString(): string {
    return `${this.call}`
  }
}

type SentValuesArgs = {
  /** The keyword of the client's `request`: `query` or `headers`. */
  name: string
  parameters: Parameter[]
}

/**
 * The query parameters or the headers of a request, as an argument of
 * the call: `query: { "limit" => limit }`. An operation with none has no
 * argument.
 */
class SentValues {
  argument: Maybe<RubyKeywordArgument>

  constructor({ name, parameters }: SentValuesArgs) {
    this.argument = parameters.length === 0
      ? nothing
      : new Present(
        new RubyKeywordArgument({
          name,
          value: new RubyHash(
            parameters.map(({ key, value }) =>
              new RubyPair({ key, value: value.encode })
            ),
          ),
        }),
      )
  }
}
