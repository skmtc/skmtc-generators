import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toTypedDictType } from './TypedDict.ts'
import { applyModifiers } from './modifiers.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TypedDictArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  items: OasSchema | OasRef<'schema'>
  schema: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TypedDictArray extends PySnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: PySubscript

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }:
      TypedDictArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toTypedDictType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new PySubscript({ value: 'list', items: [this.items] })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}
