import { GoSnippet } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toGoJsonType } from './GoJson.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type GoJsonArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  items: OasSchema | OasRef<'schema'>
  schema: OasSchema | OasRef<'schema'>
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
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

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
