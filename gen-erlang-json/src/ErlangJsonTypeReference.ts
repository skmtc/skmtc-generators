import type { DefinitionBase } from '@skmtc/core/dsl'
import { isErlangIdentifier } from '@skmtc/lang-erlang/ErlangIdentifier'

/**
 * The type of a schema that another generator inserted, as a spec of that
 * generator writes it.
 *
 * `insertNormalizedModel` gives a definition of one of two kinds:
 *
 * - For a `$ref`, the module of the model. Its type is `t()` of that
 *   module: `pet_model:t()`.
 * - For an inline schema, a type in the file of the generator that
 *   inserted it: `create_pets_body()`.
 *
 * It is exported so that a generator does not write the name `t` itself.
 */
export class ErlangJsonTypeReference {
  name: string
  /** Whether the definition is the module of a model. */
  isModel: boolean

  constructor({ identifier }: DefinitionBase) {
    this.name = identifier.name
    this.isModel = isErlangIdentifier(identifier) && identifier.type === 'module'
  }

  toString(): string {
    return this.isModel ? `${this.name}:t()` : `${this.name}()`
  }
}
