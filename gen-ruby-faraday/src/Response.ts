import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import { type RubyDataValue, toRubyDataValue } from '@skmtc/gen-ruby-data'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RESPONSE } from './base.ts'
import type { RequestCall } from './Request.ts'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  request: RequestCall
}

/**
 * The statements of a method whose response has a body: the request, and
 * the value that the method returns.
 *
 * ```ruby
 * response = @client.request(…)
 *
 * Pet.from_hash(response)
 * ```
 *
 * `type` is the YARD type of the value, and `type.decode` reads it from
 * the JSON value. gen-ruby-data writes both for the schema, so a `$ref`
 * is the class of its model. A value that is the same in JSON and in
 * Ruby is `response` itself.
 */
export class ResponseRead extends RubySnippet {
  request: RequestCall
  type: RubyDataValue

  constructor({ context, destinationPath, schema, request }: ResponseReadArgs) {
    super({ context })

    this.request = request

    this.type = toRubyDataValue({
      context,
      destinationPath,
      schema,
      required: true,
      subject: RESPONSE,
    })
  }

  override toString(): string {
    return `${RESPONSE.json} = ${this.request}

${this.type.decode}`
  }
}

/**
 * The statements of a method whose response has no body: the request,
 * and `nil`.
 *
 * ```ruby
 * @client.request(…)
 *
 * nil
 * ```
 */
export class ResponseVoid {
  request: RequestCall
  type = 'nil'

  constructor(request: RequestCall) {
    this.request = request
  }

  toString(): string {
    return `${this.request}

${this.type}`
  }
}
