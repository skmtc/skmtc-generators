import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { type RubyDataValue, toRubyDataValue } from '@skmtc/gen-ruby-data'
import { RubyAssignment, RubyNil } from '@skmtc/lang-ruby/RubyExpression'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RESPONSE } from './base.ts'
import type { RequestCall } from './Request.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResponseValueArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  request: RequestCall
}

/**
 * The statements of a method whose response has a body.
 *
 * `type` is the YARD type of the value. gen-ruby-data writes it for the
 * schema, so a `$ref` is the class of its model. A value that has two
 * forms is read from the JSON value ({@link ResponseRead}). A value that
 * is the same in JSON and in Ruby is what the request returns, so the
 * request is the one statement.
 */
export class ResponseValue extends RubySnippet {
  type: RubyDataValue
  statements: ResponseRead | RequestCall

  constructor(
    { context, destinationPath, schema, request }: ResponseValueArgs,
  ) {
    super({ context })

    this.type = toRubyDataValue({
      context,
      destinationPath,
      schema,
      required: true,
      subject: RESPONSE,
    })

    this.statements = this.type.converts
      ? new ResponseRead({ request, value: this.type.decode })
      : request
  }

  override toString(): string {
    return `${this.statements}`
  }
}

type ResponseReadArgs = {
  request: RequestCall
  /** The expression that reads the value from the variable `response`. */
  value: Stringable
}

/**
 * The request, and the value that is read from its response:
 *
 * ```ruby
 * response = @client.request(…)
 *
 * Models::Pet.from_hash(response)
 * ```
 */
class ResponseRead {
  assignment: RubyAssignment
  value: Stringable

  constructor({ request, value }: ResponseReadArgs) {
    this.assignment = new RubyAssignment({
      target: RESPONSE.json,
      value: request,
    })

    this.value = value
  }

  toString(): string {
    return `${this.assignment}

${this.value}`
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
  /** The YARD type of a method that returns no value. */
  type = 'void'
  result: RubyNil

  constructor(request: RequestCall) {
    this.request = request
    this.result = new RubyNil()
  }

  toString(): string {
    return `${this.request}

${this.result}`
  }
}
