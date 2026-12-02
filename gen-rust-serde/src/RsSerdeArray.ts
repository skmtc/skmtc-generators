import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { toRsSerdeElement } from './RsSerde.ts'
import { RsSerdeOptional } from './RsSerdeOptional.ts'

type RsSerdeArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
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
  annotation: RsSerdeOptional

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }: RsSerdeArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toRsSerdeElement({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new RsSerdeOptional({
      type: new RsGeneric({ name: 'Vec', arguments: [this.items] }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
