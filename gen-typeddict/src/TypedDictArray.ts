import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toTypedDictType } from './TypedDict.ts'
import { applyModifiers } from './modifiers.ts'

type TypedDictArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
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
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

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
