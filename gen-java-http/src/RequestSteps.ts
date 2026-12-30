import { List } from '@skmtc/core/List'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  JacksonRef,
  type JacksonType,
  toJacksonValue,
} from '@skmtc/gen-java-jackson'
import { JavaChain } from '@skmtc/lang-java/JavaChain'
import { JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaParameter } from '@skmtc/lang-java/JavaMethod'
import type { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaPathTemplate } from '@skmtc/lang-java/JavaPathTemplate'
import { JavaStringLiteral } from '@skmtc/lang-java/JavaStringLiteral'
import {
  BODY_NAME,
  JSON_MEDIA_TYPE,
  REQUEST_NAME,
  REQUEST_TYPE,
  toBodyParameterName,
} from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RequestStatementArgs = {
  operation: OasOperation
  /** The values of the request, in the order that the method sets them. */
  steps: (ParameterStep | BodyStep | Maybe<BodyStep>)[]
}

/**
 * The first statement of a method: the request, with one call for each
 * value that the method gives it.
 *
 * ```java
 * ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
 *     .path("petId", petId)
 *     .query("expand", expand);
 * ```
 */
export class RequestStatement {
  request: JavaChain

  constructor({ operation, steps }: RequestStatementArgs) {
    this.request = new JavaChain({
      receiver: new NewRequest(operation),
      calls: steps,
    })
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
  method: JavaStringLiteral
  path: JavaPathTemplate

  constructor(operation: OasOperation) {
    this.method = new JavaStringLiteral(operation.method.toUpperCase())
    this.path = new JavaPathTemplate(operation.path)
  }

  toString(): string {
    return `new ${REQUEST_TYPE}(${this.method}, ${this.path})`
  }
}

/**
 * The value of one parameter of the document, from the parameter of the
 * method: `.path("petId", petId)`, `.query("limit", limit)`,
 * `.header("X-Request-Id", xRequestId)`. The place of the parameter is
 * the method of the request that takes it. The name on the wire is the
 * first argument, and the Java name is the second. The request leaves
 * out a query parameter and a header that is `null`.
 */
export class ParameterStep {
  place: string
  wireName: JavaStringLiteral
  name: string

  constructor({ parameter, name }: NamedParameter) {
    this.place = parameter.location
    this.wireName = new JavaStringLiteral(parameter.name)
    this.name = name
  }

  toString(): string {
    return `.${this.place}(${this.wireName}, ${this.name})`
  }
}

type RequestBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The names of the parameters of the method, which the body takes its name in. */
  names: JavaNameScope
  schema: SchemaType
  required: boolean
  contentType: string
}

/**
 * The request body of an operation: the parameter of the method that
 * holds it, the line of the doc comment that describes it, and the call
 * that gives it to the request.
 *
 * The type of the parameter is the one that gen-java-jackson writes for
 * the schema: a `$ref` is the name of its model. The parser makes an
 * inline object a model, named from the operation: `CreateApiPetsBody`.
 */
export class RequestBody {
  parameter: JavaParameter
  description: JavaDocParam
  step: BodyStep

  constructor(
    {
      context,
      destinationPath,
      names,
      schema,
      required,
      contentType,
    }: RequestBodyArgs,
  ) {
    const type = toJacksonValue({
      context,
      destinationPath,
      schema,
      model: nothing,
    })

    const { name } = new BodyName(type, names)

    this.parameter = new JavaParameter({ name, type })

    this.description = new JavaDocParam({
      name,
      text: new Present(new Requirement({ required, description: nothing })),
    })

    this.step = new BodyStep({ name, required, contentType })
  }
}

/**
 * The name of the parameter that holds the request body. A body that is
 * a model has the name of the model: `Pet pet`. Any other body is `body`.
 * A name that a parameter of the document has gets a number.
 */
class BodyName {
  name: string

  constructor(type: JacksonType, names: JavaNameScope) {
    this.name = names.claim(
      type instanceof JacksonRef ? toBodyParameterName(type.name) : BODY_NAME,
    )
  }
}

type BodyStepArgs = {
  /** The name of the parameter that holds the body. */
  name: string
  required: boolean
  contentType: string
}

/**
 * The body of the request, from the parameter that holds it.
 *
 * - A required body is always sent: `.body(body)`. A body that can be
 *   absent is left out when it is `null`: `.optionalBody(body)`.
 * - A body of another JSON media type than `application/json` names its
 *   type: `.body(body, "application/merge-patch+json")`.
 */
export class BodyStep {
  required: boolean
  arguments: List<Stringable>

  constructor({ name, required, contentType }: BodyStepArgs) {
    this.required = required

    this.arguments = new List([
      name,
      contentType === JSON_MEDIA_TYPE
        ? nothing
        : new JavaStringLiteral(contentType),
    ])
  }

  toString(): string {
    return this.required
      ? `.body(${this.arguments})`
      : `.optionalBody(${this.arguments})`
  }
}

type RequirementArgs = {
  required: boolean
  /** What the document says about the parameter. */
  description: Maybe<string>
}

/**
 * Whether a caller must give a parameter, as the doc comment of a method
 * says it after the description: `(required)` or `(optional)`.
 */
export class Requirement {
  required: boolean
  description: Maybe<string>

  constructor({ required, description }: RequirementArgs) {
    this.required = required
    this.description = description
  }

  toString(): string {
    return this.required
      ? `${this.description} (required)`
      : `${this.description} (optional)`
  }
}
