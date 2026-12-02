import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toScalaCirceType } from './ScalaCirce.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'

type ScalaCirceArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** An array: `List[Pet]`, or `Option[List[Pet]]` where it can be absent. */
export class ScalaCirceArray extends ScalaSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }: ScalaCirceArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toScalaCirceType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new ScalaCirceOptional({
      type: new ScalaGeneric({ name: 'List', arguments: [this.items] }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
