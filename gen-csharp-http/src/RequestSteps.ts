import { nothing } from '@skmtc/core/Nothing'
import { List } from '@skmtc/core/List'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { CsCallChain } from '@skmtc/lang-csharp/CsCallChain'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { CsStringLiteral } from '@skmtc/lang-csharp/CsStringLiteral'
import { BODY_PARAMETER, REQUEST_NAME, REQUEST_VARIABLE } from './base.ts'
import type {
  NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RequestStatementArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
  parameters: OperationParameters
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
    { context, destinationPath, operation, parameters }: RequestStatementArgs,
  ) {
    super({ context })

    this.request = new CsCallChain({
      target: new NewRequest(operation),
      calls: [
        ...parameters.path.map((named) => new ParameterStep(named)),
        ...parameters.query.map((named) => new ParameterStep(named)),
        ...parameters.header.map((named) => new ParameterStep(named)),
        operation.toRequestBody(({ requestBody, contentType }) =>
          new BodyStep({
            required: requestBody.required,
            contentType,
          })
        ),
      ],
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
 * of the document: the request puts the value of each parameter in the
 * place of its `{name}`.
 */
class NewRequest {
  /** The static property of `HttpMethod` that is the method: `Get`. */
  method: string
  path: CsStringLiteral

  constructor(operation: OasOperation) {
    this.method = new CsName(operation.method).toPascal()
    this.path = new CsStringLiteral(operation.path)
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
class ParameterStep {
  /** The place of the parameter, as the method of `ApiRequest` names it: `Path`, `Query`, `Header`. */
  place: string
  /** The name of the parameter in the request. */
  wireName: CsStringLiteral
  /** The name of the parameter in the C# code. */
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.place = new CsName(parameter.location).toPascal()
    this.wireName = new CsStringLiteral(parameter.name)
    this.name = name
  }

  toString(): string {
    return `.With${this.place}(${this.wireName}, ${this.name})`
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
class BodyStep {
  required: boolean
  arguments: List

  constructor({ required, contentType }: BodyStepArgs) {
    this.required = required

    this.arguments = new List([
      BODY_PARAMETER,
      contentType === 'application/json'
        ? nothing
        : new CsStringLiteral(contentType),
    ])
  }

  toString(): string {
    return this.required
      ? `.WithBody(${this.arguments})`
      : `.WithOptionalBody(${this.arguments})`
  }
}
