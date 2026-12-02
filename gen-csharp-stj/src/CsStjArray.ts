import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsHeritage } from '@skmtc/lang-csharp/CsHeritage'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toCsStjType } from './CsStj.ts'
import { CsStjOptional } from './CsStjOptional.ts'

type CsStjArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An array where a type is written: `IReadOnlyList<Pet>`. The list is
 * read only, as the record that holds it is.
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

/**
 * An array where it is declared: the base of a class,
 * `public sealed partial class Tags : List<string>;`.
 *
 * `System.Text.Json` reads and writes the class as the list it extends.
 */
export class CsStjDeclaredArray extends CsSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  value: CsHeritage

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

    this.value = new CsHeritage([
      new CsGeneric({ name: 'List', arguments: [this.items] }),
    ])

    this.register({ imports: ['System.Collections.Generic'], destinationPath })
  }

  override toString(): string {
    return `${this.value}`
  }
}
