import { TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toEffectValueImpl } from './Effect.ts'
import {
  applyModifiers,
  type EffectModifiers,
  libImports,
} from './modifiers.ts'
import { EffectCheck } from './EffectCheck.ts'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { LIB, LIB_MODULE } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type EffectArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  arraySchema: OasArray
  modifiers: EffectModifiers
  generatorKey: GeneratorKey
  coerce?: boolean
}

export class EffectArray extends TsSnippet {
  type = 'array' as const
  items: TypeSystemValue
  /** `minItems` / `maxItems` — Effect's length filters serve arrays too. */
  /** The filters as one `.check(a, b)` call: `nothing` when there are none. */
  checks: Maybe<Group<EffectCheck>>
  modifiers: EffectModifiers
  /** Query-string mode — see `toString`. */
  coerce: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      arraySchema,
      modifiers,
      coerce = false,
    }: EffectArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: arraySchema.stackTrail.clone() })

    this.modifiers = modifiers
    this.coerce = coerce
    const { items, minItems, maxItems } = arraySchema

    const checks = new List([
      minItems.map((value) =>
        new EffectCheck({ context, name: 'isMinLength', value })
      ),
      maxItems.map((value) =>
        new EffectCheck({ context, name: 'isMaxLength', value })
      ),
    ])

    this.checks = Group.from(checks, '.check(', ')')

    // The items value is built by recursing through the router — a
    // snippet, never a string. This is what keeps nested refs cached.
    this.items = toEffectValueImpl({
      destinationPath,
      schema: items,
      required: true,
      context,
      coerce,
    })

    this.register({
      imports: { [LIB_MODULE]: libImports(modifiers) },
      destinationPath,
    })
  }

  override toString(): string {
    // Mutable, as gen-typescript types the same array: the two are one
    // document's types and code written against one must take the other.
    // (`mutable` takes no encoding on the array node, so the query-string
    // form below stays readonly — a query is read, never grown.)
    //
    // Off a query string a key seen once arrives as a lone value and a key
    // seen twice as a list; `?variants=thumb` is a list of one to the
    // contract, so a lone value is taken as one before the length checks.
    const array = this.coerce
      ? `${LIB}.ArrayEnsure(${this.items})`
      : `${LIB}.mutable(${LIB}.Array(${this.items}))`

    return applyModifiers(`${array}${this.checks}`, this.modifiers)
  }
}
