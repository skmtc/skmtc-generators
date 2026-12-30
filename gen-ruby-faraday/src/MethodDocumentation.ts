import { List } from '@skmtc/core/List'
import { nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Stringable } from '@skmtc/core/Stringable'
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
  paragraphs: List

  constructor({ operation, signature, returns }: MethodDocumentationArgs) {
    const tags = new List<RubyYardParam | RubyYardReturn>([
      ...signature.tags,
      new RubyYardReturn({ type: returns, description: nothing }),
    ], '\n')

    this.paragraphs = new List<Stringable>([
      operation.summary.or(operation.description),
      new Route(operation),
      tags,
    ], '\n\n')
  }

  toString(): string {
    return `${this.paragraphs}`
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
