import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toCsStjType } from '@skmtc/gen-csharp-stj'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import {
  CANCELLATION_PARAMETER,
  CLIENT_PARAMETER,
  REQUEST_VARIABLE,
} from './base.ts'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: string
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
 * `$ref` is the name of its model.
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
  destinationPath: string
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
  /** The return type of the method. */
  returnType = 'Task'

  constructor({ context, destinationPath }: ResponseVoidArgs) {
    super({ context })

    this.register({ imports: ['System.Threading.Tasks'], destinationPath })
  }

  override toString(): string {
    return `return ${CLIENT_PARAMETER}.SendAsync(${REQUEST_VARIABLE}, ${CANCELLATION_PARAMETER});`
  }
}
