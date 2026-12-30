import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { toItemTypeName } from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalaCirceArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  items: OasSchema | OasRef<'schema'>
  schema: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * An array: `List[Pet]`, or `Option[List[Pet]]` where it can be absent.
 * The enum of items that are an inline enum of one value gets the name of
 * the array with `Item`.
 */
export class ScalaCirceArray extends ScalaSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema, place }:
      ScalaCirceArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toScalaCirceValue(
      new ScalaCircePlace({ scope: place.scope, name: toItemTypeName(place.name) }),
    )({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new ScalaCirceOptional({
      type: new ScalaGeneric({ name: scalaTypes.list, arguments: [this.items] }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
