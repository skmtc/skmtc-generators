import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toPydanticType } from './Pydantic.ts'
import { applyModifiers } from './modifiers.ts'

type PydanticArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class PydanticArray extends PySnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: PySubscript

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }:
      PydanticArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toPydanticType({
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
