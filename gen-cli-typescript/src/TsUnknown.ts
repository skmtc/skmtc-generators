import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { GenerateContextType } from '@skmtc/core/generate'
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
  /** Left out when the value is built with no schema: it is then required. */
  modifiers?: Modifiers
}

export class TsUnknown extends TsSnippet {
  type = 'unknown' as const
  /**
   * `unknown` takes `undefined` and `null` already, so the modifiers do not
   * change the type. An object reads `required` to know whether the property
   * can be left out: without it, a property with no type was always required.
   */
  modifiers: Modifiers

  constructor({ context, generatorKey, schema, modifiers = { required: true, nullable: false } }: ConstructorArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers
  }

  override toString(): string {
    return 'unknown'
  }
}
