import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toScalaCirceType } from '@skmtc/gen-scala-circe'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
}

/**
 * The last call of a method whose response has a body: the JSON of the
 * response is read as the type that gen-scala-circe writes for its
 * schema.
 *
 * ```scala
 * .as[List[Pet]]
 * ```
 */
export class ResponseRead extends ScalaSnippet {
  type: TypeSystemValue

  constructor({ context, destinationPath, schema }: ResponseReadArgs) {
    super({ context })

    this.type = toScalaCirceType({ schema, required: true, destinationPath, context })
  }

  override toString(): string {
    return `.as[${this.type}]`
  }
}

/**
 * The last call of a method whose response has no body: nothing is read.
 *
 * ```scala
 * .asUnit
 * ```
 */
export class ResponseDiscard {
  type = 'Unit'

  toString(): string {
    return '.asUnit'
  }
}

/**
 * The type that a method gives: an sttp request that is not sent yet,
 * whose response is the value or the error.
 *
 * ```scala
 * Request[Either[ApiError, Pet]]
 * ```
 */
export class RequestType {
  response: ResponseRead | ResponseDiscard

  constructor(response: ResponseRead | ResponseDiscard) {
    this.response = response
  }

  toString(): string {
    return `Request[Either[ApiError, ${this.response.type}]]`
  }
}
