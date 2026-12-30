import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { ErlangLocalType } from '@skmtc/lang-erlang/ErlangLocalType'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { TYPE_NAME } from './base.ts'
import { ErlangJsonProjection } from './ErlangJsonProjection.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Constructor arguments for {@link ErlangJsonType}. */
export type ErlangJsonTypeArgs = {
  context: GenerateContextType
  /** The file of the generator that reads the type. */
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type when the document gives the schema none. */
  fallbackName: string
}

/**
 * The type of a schema that another generator reads, as a spec of that
 * generator writes it. It is for a value that the generator only sends:
 * the parameters and the body of an operation.
 *
 * - A `$ref` is the type `t()` of the model's module: `pet_model:t()`.
 * - A schema with no name becomes a type in the file of the generator
 *   that reads it, under `fallbackName`: `get_pets_opts()`. Such a schema
 *   is the object of `operation.toParametersObject()`, or an array or a
 *   scalar. The parser makes each other inline object, enum and union a
 *   component, with a `$ref`.
 *
 * It is exported so that a generator does not write the name `t` itself.
 */
export class ErlangJsonType extends ErlangSnippet {
  reference: ErlangRemoteType | ErlangLocalType

  constructor(
    { context, destinationPath, schema, fallbackName }: ErlangJsonTypeArgs,
  ) {
    super({ context })

    const inserted = schema.isRef()
      ? context.insert({ projection: ErlangJsonProjection, ref: schema, destinationPath })
      : context.insert({ projection: ErlangJsonProjection, schema, name: fallbackName, destinationPath })

    const name = inserted.toName()

    this.reference = schema.isRef()
      ? new ErlangRemoteType({ module: name, name: TYPE_NAME })
      : new ErlangLocalType(name)
  }

  override toString(): string {
    return `${this.reference}`
  }
}
