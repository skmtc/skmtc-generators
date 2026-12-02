import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { CsCallChain } from '@skmtc/lang-csharp/CsCallChain'
import { CsList } from '@skmtc/lang-csharp/CsList'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toStringLiteral } from '@skmtc/lang-csharp/toStringLiteral'
import { BODY_PARAMETER, REQUEST_NAME, REQUEST_VARIABLE } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'
import { PathTemplate } from './PathTemplate.ts'

type RequestStatementArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  /** The parameters and the body of the request, in the order they are set. */
  steps: (Stringable | undefined)[]
}

/**
 * The first statement of a method: the request, with one call for each
 * parameter and for the body.
 *
 * ```csharp
 * var request = new ApiRequest(HttpMethod.Get, "/pets/{petId}")
 *     .WithPath("petId", petId)
 *     .WithQuery("limit", limit);
 * ```
 */
export class RequestStatement extends CsSnippet {
  request: CsCallChain

  constructor(
    { context, destinationPath, operation, steps }: RequestStatementArgs,
  ) {
    super({ context })

    this.request = new CsCallChain({
      target: new NewRequest(operation),
      calls: steps,
    })

    // `HttpMethod` is a type of this namespace.
    this.register({ imports: ['System.Net.Http'], destinationPath })
  }

  override toString(): string {
    return `var ${REQUEST_VARIABLE} = ${this.request};`
  }
}

/**
 * The request of an operation, from the hand-written `ApiRequest`:
 * `new ApiRequest(HttpMethod.Get, "/pets/{petId}")`. The path is the text
 * of the document.
 */
class NewRequest {
  /** The static property of `HttpMethod` that is the method: `Get`. */
  method: string
  path: PathTemplate

  constructor(operation: OasOperation) {
    this.method = new CsName(operation.method).toPascal()
    this.path = new PathTemplate(operation.path)
  }

  toString(): string {
    return `new ${REQUEST_NAME}(HttpMethod.${this.method}, ${this.path})`
  }
}

/**
 * One parameter of the request: `.WithPath("petId", petId)`,
 * `.WithQuery("limit", limit)`, `.WithHeader("X-Request-Id", xRequestId)`.
 *
 * The hand-written `ApiRequest` has one method for each place of a
 * parameter. It leaves out a query parameter and a header that are
 * `null`.
 */
export class ParameterStep {
  /** The place of the parameter, as the method of `ApiRequest` names it: `Path`, `Query`, `Header`. */
  place: string
  /** The name of the parameter in the request. */
  wireName: string
  /** The name of the parameter in the C# code. */
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.place = new CsName(parameter.location).toPascal()
    this.wireName = parameter.name
    this.name = name
  }

  toString(): string {
    return `.With${this.place}(${toStringLiteral(this.wireName)}, ${this.name})`
  }
}

type BodyStepArgs = {
  required: boolean
  contentType: string
}

/**
 * The body of the request: `.WithBody(body)`.
 *
 * - A required body is always sent. A body that can be absent goes
 *   through `WithOptionalBody`, which sends none for `null`.
 * - A body of another JSON media type than `application/json` names its
 *   type: `.WithBody(body, "application/merge-patch+json")`.
 */
export class BodyStep {
  required: boolean
  arguments: CsList

  constructor({ required, contentType }: BodyStepArgs) {
    this.required = required

    this.arguments = CsList.toArguments([
      BODY_PARAMETER,
      contentType === 'application/json'
        ? undefined
        : new ContentTypeArgument(contentType),
    ])
  }

  toString(): string {
    return `.${
      this.required ? 'WithBody' : 'WithOptionalBody'
    }(${this.arguments})`
  }
}

/** The media type of a body, as an argument: `"application/merge-patch+json"`. */
class ContentTypeArgument {
  contentType: string

  constructor(contentType: string) {
    this.contentType = contentType
  }

  toString(): string {
    return toStringLiteral(this.contentType)
  }
}
