import type { OasOperation } from '@skmtc/core/OasOperation'
import { RsStringLiteral } from '@skmtc/lang-rust/RsStringLiteral'
import type { NamedParameter } from './OperationParameters.ts'

/**
 * The start of a request: the method and the path of the operation, as
 * the document writes them.
 *
 * ```rust
 * self.request(reqwest::Method::GET, "/pets/{petId}")
 * ```
 */
export class RequestStart {
  /** The method in capitals, which is the name of its constant in reqwest. */
  method: string
  path: RsStringLiteral

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = new RsStringLiteral(operation.path)
  }

  toString(): string {
    return `self.request(reqwest::Method::${this.method}, ${this.path})`
  }
}

/**
 * The step that gives the request one parameter of the document, under
 * the name that the document has for it. It starts with its own line
 * break, so the steps of a request follow one another with nothing
 * between them:
 *
 * ```rust
 * .path("petId", pet_id)
 * .query("limit", limit)
 * .header("X-Request-Id", x_request_id)
 * ```
 *
 * The request of the hand-written client has a method for each place of a
 * parameter, with the name of the place: `path`, `query` and `header`.
 */
export class ParameterStep {
  /** The place of the parameter in the request, which is the method of the request that takes it. */
  method: string
  /** The name of the parameter on the wire. */
  key: RsStringLiteral
  /** The parameter of the Rust method that holds the value. */
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.method = parameter.location
    this.key = new RsStringLiteral(parameter.name)
    this.name = name
  }

  toString(): string {
    return `
    .${this.method}(${this.key}, ${this.name})`
  }
}

type BodyStepArgs = {
  /** The media type of the body in the document. */
  contentType: string
  /** The parameter of the Rust method that holds the body. */
  name: string
}

/**
 * The step that gives the request its body, as JSON, on its own line:
 * `.body("application/json", body)`.
 */
export class BodyStep {
  contentType: RsStringLiteral
  name: string

  constructor({ contentType, name }: BodyStepArgs) {
    this.contentType = new RsStringLiteral(contentType)
    this.name = name
  }

  toString(): string {
    return `
    .body(${this.contentType}, ${this.name})`
  }
}

/** The operation has no body: the request has no step for it. */
export class NoBody {
  toString(): string {
    return ''
  }
}

/** The step that sends the request and reads the JSON of the response: `.fetch()`. */
export class FetchStep {
  toString(): string {
    return '.fetch()'
  }
}

/** The step that sends the request and reads no value from the response: `.send()`. */
export class SendStep {
  toString(): string {
    return '.send()'
  }
}
