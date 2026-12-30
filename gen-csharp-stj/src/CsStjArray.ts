import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toCsStjType } from './CsStj.ts'
import { CsStjOptional } from './CsStjOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type CsStjArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An array: `IReadOnlyList<Pet>`. The list is read only, as the record
 * that holds it is.
 */
export class CsStjArray extends CsSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: CsStjOptional

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }:
      CsStjArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toCsStjType({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
    })

    this.annotation = new CsStjOptional({
      type: new CsGeneric({ name: 'IReadOnlyList', arguments: [this.items] }),
      modifiers,
    })

    this.register({ imports: ['System.Collections.Generic'], destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
