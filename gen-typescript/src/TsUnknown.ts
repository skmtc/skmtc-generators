import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from '@skmtc/lang-typescript'

type ConstructorArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  /**
   * The originating schema node — for fine-grained attribution. Optional:
   * `TsUnknown` may also be built internally with no originating node, in
   * which case the pointer is inherited.
   */
  schema?: OasSchema | OasRef<'schema'>
  /**
   * `TsObject` reads `required` to write the `?` of a key. Without modifiers
   * the value is required: a record's value, for example.
   */
  modifiers?: Modifiers
}

export class TsUnknown extends TsSnippet {
  type = 'unknown' as const
  modifiers: Modifiers

  constructor({ context, generatorKey, schema, modifiers = { required: true } }: ConstructorArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers
  }

  override toString(): string {
    return 'unknown'
  }
}
