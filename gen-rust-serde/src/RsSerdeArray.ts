import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption, RsVec } from '@skmtc/lang-rust/RsType'
import { toRsSerdeElement } from './RsSerde.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RsSerdeArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  items: OasSchema | OasRef<'schema'>
  schema: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An array: `Vec<Pet>`, or `Option<Vec<Pet>>` where it can be absent. A
 * `Vec` keeps its items on the heap, so an item of the model's own cycle
 * needs no `Box`.
 */
export class RsSerdeArray extends RsSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: RsOption

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }: RsSerdeArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toRsSerdeElement({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new RsOption({ type: new RsVec(this.items), modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
