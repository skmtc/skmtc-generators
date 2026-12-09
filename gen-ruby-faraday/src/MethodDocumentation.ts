import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyList } from '@skmtc/lang-ruby/RubyList'
import { type RubyYardParam, RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import type { MethodSignature } from './MethodSignature.ts'

type MethodDocumentationArgs = {
  operation: OasOperation
  signature: MethodSignature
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
 * # @return [Models::Pet]
 * ```
 */
export class MethodDocumentation {
  /** `nothing` for an operation that says nothing about itself. */
  summary: Maybe<string>
  route: Route
  tags: RubyList<RubyYardParam | RubyYardReturn>

  constructor({ operation, signature, returns }: MethodDocumentationArgs) {
    this.summary = operation.summary.or(operation.description)
    this.route = new Route(operation)

    this.tags = RubyList.toLines([
      ...signature.tags,
      new RubyYardReturn({ type: returns }),
    ])
  }

  toString(): string {
    return this.summary
      .map((summary) =>
        `${summary}

${this.route}

${this.tags}`
      )
      .valueOr(`${this.route}

${this.tags}`)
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
