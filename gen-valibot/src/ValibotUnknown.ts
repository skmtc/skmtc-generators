import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey, GenerateContextType, Modifiers, OasRef, OasSchema } from '@skmtc/core'
import { applyModifiers } from './applyModifiers.ts'

type ValibotUnknownArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
  /**
   * The originating schema node — for fine-grained attribution. Optional:
   * `ValibotUnknown` may also be built internally with no originating node.
   */
  schema?: OasSchema | OasRef<'schema'>
  /**
   * Valibot requires the key of a `v.unknown()` property to be present, so an
   * optional property needs `v.optional` like any other. Without modifiers
   * the value is required: a record's value, for example.
   */
  modifiers?: Modifiers
}

export class ValibotUnknown extends TsSnippet {
  type = 'unknown' as const
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    schema,
    modifiers = { required: true }
  }: ValibotUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    return applyModifiers('v.unknown()', this.modifiers)
  }
}
