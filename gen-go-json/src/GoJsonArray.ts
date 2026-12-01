import { GoSnippet } from '@skmtc/lang-go'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toGoJsonType } from './GoJson.ts'

type GoJsonArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An array: `[]Pet`. A slice can be `nil`, which is its absent value, so
 * it is never a pointer.
 */
export class GoJsonArray extends GoSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }:
      GoJsonArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toGoJsonType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })
  }

  override toString(): string {
    return `[]${this.items}`
  }
}
