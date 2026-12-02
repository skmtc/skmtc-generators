import type { Stringable } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { JavaChain } from '@skmtc/lang-java/JavaChain'
import { JavaList } from '@skmtc/lang-java/JavaList'
import { JavaPathTemplate } from '@skmtc/lang-java/JavaPathTemplate'
import { toStringLiteral } from '@skmtc/lang-java/toStringLiteral'
import { BODY_NAME, OPTIONS_NAME, REQUEST_NAME, REQUEST_TYPE } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

type RequestStatementArgs = {
  operation: OasOperation
  /** The values of the request, in the order that the method sets them. */
  steps: (PathStep | OptionStep | BodyStep | undefined)[]
}

/**
 * The first statement of a method: the request, with one call for each
 * value that the method gives it.
 *
 * ```java
 * ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
 *   .path("petId", petId)
 *   .query("expand", options.expand());
 * ```
 */
export class RequestStatement {
  request: JavaChain

  constructor({ operation, steps }: RequestStatementArgs) {
    this.request = new JavaChain({ receiver: new NewRequest(operation), calls: steps })
  }

  toString(): string {
    return `${REQUEST_TYPE} ${REQUEST_NAME} = ${this.request};`
  }
}

/**
 * A new request, with the method and the path of the operation as the
 * document writes them: `new ApiRequest("GET", "/pets/{petId}")`. The
 * hand-written client puts a value in the place of each `{name}`.
 */
class NewRequest {
  method: string
  path: JavaPathTemplate

  constructor(operation: OasOperation) {
    this.method = toStringLiteral(operation.method.toUpperCase())
    this.path = new JavaPathTemplate(operation.path)
  }

  toString(): string {
    return `new ${REQUEST_TYPE}(${this.method}, ${this.path})`
  }
}

/**
 * The value of one `{name}` of the path, from the parameter of the
 * method: `.path("petId", petId)`. The name on the wire is the first
 * argument, and the Java name is the second.
 */
export class PathStep {
  wireName: string
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.wireName = toStringLiteral(parameter.name)
    this.name = name
  }

  toString(): string {
    return `.path(${this.wireName}, ${this.name})`
  }
}

type OptionStepArgs = {
  /** The place of the parameter, which is the method of the request that takes it. */
  place: 'query' | 'header'
  named: NamedParameter
}

/**
 * One query parameter or one header, from the options record of the
 * method: `.query("limit", options.limit())`. The request leaves out a
 * value that is `null`.
 */
export class OptionStep {
  place: 'query' | 'header'
  wireName: string
  name: string

  constructor({ place, named }: OptionStepArgs) {
    this.place = place
    this.wireName = toStringLiteral(named.parameter.name)
    this.name = named.name
  }

  toString(): string {
    return `.${this.place}(${this.wireName}, ${OPTIONS_NAME}.${this.name}())`
  }
}

type BodyStepArgs = {
  required: boolean
  contentType: string
}

/**
 * The body of the request, from the parameter `body`.
 *
 * - A required body is always sent: `.body(body)`. A body that can be
 *   absent is left out when it is `null`: `.optionalBody(body)`.
 * - A body of another JSON media type than `application/json` names its
 *   type: `.body(body, "application/merge-patch+json")`.
 */
export class BodyStep {
  call: 'body' | 'optionalBody'
  arguments: JavaList<Stringable>

  constructor({ required, contentType }: BodyStepArgs) {
    this.call = required ? 'body' : 'optionalBody'

    this.arguments = JavaList.toArguments([
      BODY_NAME,
      contentType === 'application/json' ? undefined : toStringLiteral(contentType),
    ])
  }

  toString(): string {
    return `.${this.call}(${this.arguments})`
  }
}
