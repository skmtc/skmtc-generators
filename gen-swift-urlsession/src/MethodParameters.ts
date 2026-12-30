import type { GenerateContextType } from '@skmtc/core/generate'
import { nothing, type Maybe, type Nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { SwiftCodableType } from '@skmtc/gen-swift-codable'
import { SwiftArgument, SwiftCall } from '@skmtc/lang-swift/SwiftCall'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftParameter } from '@skmtc/lang-swift/SwiftParameter'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftStringLiteral } from '@skmtc/lang-swift/SwiftStringLiteral'
import {
  BODY,
  CONTENT_TYPE_LABEL,
  JSON_CONTENT_TYPE,
  RESERVED_NAMES,
  toBodyTypeName,
  toParameterName,
  toParameterTypeName,
} from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodParametersArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The name of the method: an inline schema of the operation gets a type named after it. */
  methodName: string
}

/**
 * The parameters of a method: each path parameter, each query parameter,
 * each header and the body of an operation. The signature of the method,
 * its request and its comment read them from here.
 *
 * Two parameters can give one Swift name (`id` in the path and `id` in
 * the query). Swift refuses two parameters of one name, so the second
 * gets a number.
 */
export class MethodParameters {
  /** In the order of the request: path, query, header, body. */
  all: (MethodParameter | BodyParameter)[]
  /** In the order of the signature: the required parameters come first. */
  signature: (MethodParameter | BodyParameter)[]

  constructor(
    { context, destinationPath, operation, methodName }: MethodParametersArgs,
  ) {
    const names = new SwiftNameScope(RESERVED_NAMES)

    const body = operation.toRequestBody((
      { schema, requestBody, contentType },
    ) =>
      new BodyParameter({
        context,
        destinationPath,
        schema: schema.origin === 'root' ? schema.resolve() : schema,
        required: requestBody.required,
        contentType,
        methodName,
      })
    )

    this.all = [
      ...operation.toParams(['path', 'query', 'header']).map((parameter) =>
        new MethodParameter({
          context,
          destinationPath,
          parameter,
          name: names.claim(toParameterName(parameter.name)),
          methodName,
        })
      ),
      ...body.map((body) => [body]).valueOr([]),
    ]

    this.signature = this.all.toSorted((first, second) =>
      Number(second.required) - Number(first.required)
    )
  }
}

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  parameter: OasParameter
  /** The Swift name: from `toParameterName`, and unique in its method. */
  name: string
  methodName: string
}

/**
 * A parameter of the document, in the three places where a method
 * writes it: its signature (`limit: Int? = nil`), its request
 * (`.query("limit", limit)`) and its comment.
 *
 * Its type is the one that gen-swift-codable writes for the schema, so a
 * `$ref` is the name of its model. The step of the request has the name
 * of the place of the parameter: `path`, `query` or `header`. The
 * hand-written function of that name writes the text of the value, and
 * sets nothing for a value that is `nil`.
 */
export class MethodParameter extends SwiftSnippet {
  /** A path always has a value for each of its parts. */
  required: boolean
  parameter: SwiftParameter
  step: SwiftCall
  doc: Maybe<ParameterDoc>

  constructor(
    { context, destinationPath, parameter, name, methodName }:
      MethodParameterArgs,
  ) {
    super({ context })

    this.required = parameter.location === 'path' || parameter.required

    this.parameter = new SwiftParameter({
      name,
      type: new SwiftCodableType({
        context,
        destinationPath,
        schema: parameter.toSchema(),
        required: this.required,
        name: toParameterTypeName(methodName, name),
      }),
      optional: !this.required,
    })

    this.step = new SwiftCall({
      callee: parameter.location,
      arguments: [new SwiftStringLiteral(parameter.name), name],
    })

    this.doc = parameter.description.map((description) => new ParameterDoc({ name, description }))
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type BodyParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  required: boolean
  contentType: string
  methodName: string
}

/**
 * The JSON body of an operation, in the two places where a method
 * writes it: its signature (`body: NewPet`) and its request
 * (`.body(body)`). A body of another JSON media type than
 * `application/json` names its type:
 * `.body(body, contentType: "application/merge-patch+json")`.
 */
export class BodyParameter extends SwiftSnippet {
  required: boolean
  parameter: SwiftParameter
  step: SwiftCall
  doc: Nothing = nothing

  constructor(
    { context, destinationPath, schema, required, contentType, methodName }:
      BodyParameterArgs,
  ) {
    super({ context })

    this.required = required

    this.parameter = new SwiftParameter({
      name: BODY,
      type: new SwiftCodableType({
        context,
        destinationPath,
        schema,
        required,
        name: toBodyTypeName(methodName),
      }),
      optional: !required,
    })

    this.step = new SwiftCall({
      callee: BODY,
      arguments: [
        BODY,
        contentType === JSON_CONTENT_TYPE ? nothing : new SwiftArgument({
          label: new Present(CONTENT_TYPE_LABEL),
          value: new SwiftStringLiteral(contentType),
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ParameterDocArgs = {
  name: string
  description: string
}

/** The line of a comment that says what a parameter is: `- Parameter limit: How many pets.` */
export class ParameterDoc {
  name: string
  description: string

  constructor({ name, description }: ParameterDocArgs) {
    this.name = name
    this.description = description
  }

  toString(): string {
    return `- Parameter ${this.name}: ${this.description}`
  }
}
