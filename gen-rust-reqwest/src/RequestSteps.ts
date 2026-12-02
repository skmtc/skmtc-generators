import type { Stringable } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { toStringLiteral } from '@skmtc/lang-rust/toStringLiteral'
import { BODY_PARAMETER } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

/**
 * The first call of a method: the request, from the hand-written client.
 * The path is as the document writes it, and the client puts each path
 * parameter in its place.
 *
 * ```rust
 * .request("GET", "/pets/{petId}")
 * ```
 */
export class RequestStart {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = toStringLiteral(operation.method.toUpperCase())
    this.path = toStringLiteral(operation.path)
  }

  toString(): string {
    return `.request(${this.method}, ${this.path})`
  }
}

/**
 * One path parameter: its name in the document, and the parameter of the
 * method that has its value.
 *
 * ```rust
 * .path("petId", &pet_id)
 * ```
 */
export class PathStep {
  placeholder: string
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.placeholder = toStringLiteral(parameter.name)
    this.name = name
  }

  toString(): string {
    return `.path(${this.placeholder}, &${this.name})`
  }
}

/**
 * The query parameters of a request, or its headers, from the struct
 * that the method takes. The call of the client and the parameter of the
 * method have one name.
 *
 * ```rust
 * .query(&query)
 * .headers(&headers)
 * ```
 */
export class ParametersStep {
  parameterName: string

  constructor(parameterName: string) {
    this.parameterName = parameterName
  }

  toString(): string {
    return `.${this.parameterName}(&${this.parameterName})`
  }
}

/**
 * The body of a request, as JSON, with the media type that the document
 * gives it.
 *
 * ```rust
 * .body("application/json", &body)
 * ```
 */
export class BodyStep {
  contentType: string

  constructor(contentType: string) {
    this.contentType = toStringLiteral(contentType)
  }

  toString(): string {
    return `.body(${this.contentType}, &${BODY_PARAMETER})`
  }
}

/**
 * The last call of a method whose response has a body: the request is
 * sent, and the JSON of the response is read into the type of the
 * method's result.
 *
 * ```rust
 * .fetch()
 * ```
 */
export class ResponseDecode {
  /** The type of the value of the response: `Pet`, `Vec<Pet>`. */
  type: Stringable

  constructor(type: Stringable) {
    this.type = type
  }

  toString(): string {
    return '.fetch()'
  }
}

/**
 * The last call of a method whose response has no body: the request is
 * sent, and nothing is read.
 *
 * ```rust
 * .send()
 * ```
 */
export class ResponseDiscard {
  /** The type of a result with no value. */
  type = '()'

  toString(): string {
    return '.send()'
  }
}
