import type { OasOperation } from '@skmtc/core/OasOperation'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import { BODY } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

/**
 * The first call of a method: the request of the hand-written client,
 * with the method and the path as the document writes them.
 *
 * ```scala
 * .request(Method.GET, "/pets/{petId}")
 * ```
 */
export class RequestLine {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `.request(Method.${this.method}, ${toStringLiteral(this.path)})`
  }
}

/** Where a parameter is in a request. Each is a method of the hand-written `ApiRequest`. */
type ParameterLocation = 'path' | 'query' | 'header'

type ParameterStepArgs = {
  location: ParameterLocation
  named: NamedParameter
}

/**
 * One parameter of a request, with its name on the wire and its Scala
 * name:
 *
 * ```scala
 * .path("petId", petId)
 * .query("limit", limit)
 * .header("X-Request-Id", xRequestId)
 * ```
 *
 * The hand-written `ApiRequest` writes the value, and leaves out one
 * that is `None`.
 */
export class ParameterStep {
  location: ParameterLocation
  wireName: string
  name: string

  constructor({ location, named }: ParameterStepArgs) {
    this.location = location
    this.wireName = named.parameter.name
    this.name = named.name
  }

  toString(): string {
    return `.${this.location}(${toStringLiteral(this.wireName)}, ${this.name})`
  }
}

/**
 * The JSON body of a request, with its media type:
 *
 * ```scala
 * .body(body, "application/json")
 * ```
 *
 * The hand-written `ApiRequest` sends no body for one that is `None`.
 */
export class BodyStep {
  contentType: string

  constructor(contentType: string) {
    this.contentType = contentType
  }

  toString(): string {
    return `.${BODY}(${BODY}, ${toStringLiteral(this.contentType)})`
  }
}
