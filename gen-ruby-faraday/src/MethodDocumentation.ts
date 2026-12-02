import type { Stringable } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { RubyList } from '@skmtc/lang-ruby/RubyList'
import { RubyYardParam, RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import type { OperationParameters } from './OperationParameters.ts'
import type { RequestBody } from './Request.ts'

type MethodDocumentationArgs = {
  operation: OasOperation
  parameters: OperationParameters
  body: RequestBody | undefined
  /** The YARD type of the value that the method returns. */
  returns: Stringable
}

/**
 * The comment above a method: what the operation does, its method and
 * path, and a YARD tag for each parameter and for the result.
 *
 * ```ruby
 * # Find a pet by its id.
 * #
 * # GET /pets/{petId}
 * #
 * # @param pet_id [Integer] The id of the pet.
 * # @return [Pet]
 * ```
 */
export class MethodDocumentation {
  summary: Summary
  route: Route
  tags: RubyList<RubyYardParam | RubyYardReturn>

  constructor(
    { operation, parameters, body, returns }: MethodDocumentationArgs,
  ) {
    this.summary = new Summary(operation.summary ?? operation.description)
    this.route = new Route(operation)

    this.tags = RubyList.toLines([
      ...parameters.path.map((parameter) =>
        new RubyYardParam({
          name: parameter.name,
          type: parameter,
          description: parameter.description,
        })
      ),
      body?.tag,
      ...[...parameters.query, ...parameters.header].map((parameter) =>
        new RubyYardParam({
          name: parameter.name,
          type: parameter,
          description: parameter.description,
        })
      ),
      new RubyYardReturn({ type: returns }),
    ])
  }

  toString(): string {
    return `${this.summary}${this.route}

${this.tags}`
  }
}

/** What an operation does, with the blank line below it. An operation that says nothing has neither. */
class Summary {
  text: string | undefined

  constructor(text: string | undefined) {
    this.text = text
  }

  toString(): string {
    return this.text === undefined ? '' : `${this.text}

`
  }
}

/** The method and the path of an operation, as the document writes them: `GET /pets/{petId}`. */
class Route {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `${this.method} ${this.path}`
  }
}
