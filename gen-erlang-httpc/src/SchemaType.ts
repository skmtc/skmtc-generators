import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import {
  ErlangJsonProjection,
  ErlangJsonTypeReference,
} from '@skmtc/gen-erlang-json'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'

type SchemaTypeArgs = {
  context: GenerateContextType
  /** The file of the service that reads the type. */
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type when the document gives the schema none. */
  fallbackName: string
}

/**
 * The type of a schema of an operation, as a spec writes it:
 * `pet_model:t()`, `get_api_pets_response()`.
 *
 * gen-erlang-json renders the schema. A `$ref` is the module of its
 * model. A schema with no name becomes a type of the service's module,
 * under `fallbackName`.
 */
export class SchemaType extends ErlangSnippet {
  reference: ErlangJsonTypeReference

  constructor(
    { context, destinationPath, schema, fallbackName }: SchemaTypeArgs,
  ) {
    super({ context })

    this.reference = new ErlangJsonTypeReference(
      context.insertNormalizedModel(ErlangJsonProjection, {
        schema,
        fallbackName,
        destinationPath,
      }),
    )
  }

  override toString(): string {
    return `${this.reference}`
  }
}
