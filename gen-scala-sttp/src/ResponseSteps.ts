import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toScalaCirceValue } from '@skmtc/gen-scala-circe/ScalaCirce'
import type { ScalaCircePlace } from '@skmtc/gen-scala-circe/ScalaCircePlace'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { API_ERROR_NAME, REQUEST_TYPE } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** Where the type is written: the file of the service declares an inline enum of one value. */
  place: ScalaCircePlace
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

  constructor({ context, destinationPath, schema, place }: ResponseReadArgs) {
    super({ context })

    this.type = toScalaCirceValue(place)({ schema, required: true, destinationPath, context })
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
  type = scalaTypes.unit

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
  request: ScalaGeneric

  constructor(value: Stringable) {
    this.request = new ScalaGeneric({
      name: REQUEST_TYPE.name,
      arguments: [
        new ScalaGeneric({ name: scalaTypes.either, arguments: [API_ERROR_NAME, value] }),
      ],
    })
  }

  toString(): string {
    return `${this.request}`
  }
}
