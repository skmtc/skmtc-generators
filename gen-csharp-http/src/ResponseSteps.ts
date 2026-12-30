import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toCsStjType } from '@skmtc/gen-csharp-stj/CsStj'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import {
  CANCELLATION_PARAMETER,
  CLIENT_PARAMETER,
  REQUEST_VARIABLE,
} from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
}

/**
 * The last statement of a method whose response has a body: the request
 * is sent, and the JSON of the response is read as the type of its
 * schema.
 *
 * ```csharp
 * return client.SendAsync<Pet>(request, cancellationToken);
 * ```
 *
 * The type is the one that gen-csharp-stj writes for the schema, so a
 * `$ref` to a model is the name of the model.
 */
export class ResponseRead extends CsSnippet {
  type: TypeSystemValue
  /** The return type of the method: `Task<Pet>`. */
  returnType: CsGeneric

  constructor({ context, destinationPath, schema }: ResponseReadArgs) {
    super({ context })

    this.type = toCsStjType({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.returnType = new CsGeneric({ name: 'Task', arguments: [this.type] })

    this.register({ imports: ['System.Threading.Tasks'], destinationPath })
  }

  override toString(): string {
    return `return ${CLIENT_PARAMETER}.SendAsync<${this.type}>(${REQUEST_VARIABLE}, ${CANCELLATION_PARAMETER});`
  }
}

type ResponseVoidArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
}

/**
 * The last statement of a method whose response has no body: the request
 * is sent, and nothing is read.
 *
 * ```csharp
 * return client.SendAsync(request, cancellationToken);
 * ```
 */
export class ResponseVoid extends CsSnippet {
  /** The return type of the method: `Task`. */
  returnType: TaskType

  constructor({ context, destinationPath }: ResponseVoidArgs) {
    super({ context })

    this.returnType = new TaskType()

    this.register({ imports: ['System.Threading.Tasks'], destinationPath })
  }

  override toString(): string {
    return `return ${CLIENT_PARAMETER}.SendAsync(${REQUEST_VARIABLE}, ${CANCELLATION_PARAMETER});`
  }
}

/** The return type of a method that gives no value when its request is done. */
class TaskType {
  toString(): string {
    return 'Task'
  }
}
