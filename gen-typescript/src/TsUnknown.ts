import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from '@skmtc/lang-typescript'

type ConstructorArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  /** The originating schema node, for fine-grained attribution. */
  schema: OasSchema | OasRef<'schema'>
  /**
   * `TsObject` reads `required` to write the `?` of a key. Without modifiers
   * the value is required: a record's value, for example.
   */
  modifiers?: Modifiers
}

export class TsUnknown extends TsSnippet {
  type = 'unknown' as const
  modifiers: Modifiers

  constructor({ context, generatorKey, schema, modifiers = { required: true, nullable: false } }: ConstructorArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
  }

  override toString(): string {
    return 'unknown'
  }
}
