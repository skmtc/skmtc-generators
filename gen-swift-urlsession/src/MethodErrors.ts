import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import { SwiftCodableType } from '@skmtc/gen-swift-codable'
import { ERROR, isErrorStatus, toErrorTypeName } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodErrorsArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The name of the method. */
  methodName: string
}

/**
 * The line of a method's comment that says what the method throws, and
 * the model of each error response that the document declares.
 *
 * ```swift
 * /// - Throws: `APIError` for a status outside 200 to 299. The document gives its body as `ErrorBody` for 404, `ErrorBody` for default.
 * ```
 *
 * A caller reads the body with `try error.decode(ErrorBody.self)`. Only
 * an error response whose schema is a `$ref` is in the line. The parser
 * makes an inline object, union or enum a component, so it has a `$ref`
 * (`GetApiPets500Response`). An inline array or scalar has no model that
 * a caller can name. The comment leaves the line out when no response
 * has a model.
 */
export class MethodErrors {
  bodies: List<ErrorBodyDoc>

  constructor(
    { context, destinationPath, operation, methodName }: MethodErrorsArgs,
  ) {
    this.bodies = new List<ErrorBodyDoc>(
      Object.entries(operation.responses)
        .filter(([status]) => isErrorStatus(status))
        .map(([status, response]): Maybe<ErrorBodyDoc> =>
          response.resolve().toSchema()
            .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)
            .map((schema) =>
              schema.isRef()
                ? new ErrorBodyDoc({
                  context,
                  destinationPath,
                  status,
                  schema,
                  methodName,
                })
                : nothing
            )
        ),
    )
  }

  toString(): string {
    return `- Throws: \`${ERROR}\` for a status outside 200 to 299. The document gives its body as ${this.bodies}.`
  }
}

type ErrorBodyDocArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The status of the response, as the document writes it: `404`, `4XX`, `default`. */
  status: string
  schema: OasRef<'schema'>
  methodName: string
}

/** The model of one error response, and its status: `` `ErrorBody` for 404 ``. */
class ErrorBodyDoc {
  status: string
  type: SwiftCodableType

  constructor(
    { context, destinationPath, status, schema, methodName }: ErrorBodyDocArgs,
  ) {
    this.status = status
    this.type = new SwiftCodableType({
      context,
      destinationPath,
      schema,
      required: true,
      name: toErrorTypeName(methodName),
    })
  }

  toString(): string {
    return `\`${this.type}\` for ${this.status}`
  }
}
