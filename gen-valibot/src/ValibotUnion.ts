import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { toValibotValue } from './Valibot.ts'
import { applyModifiers } from './applyModifiers.ts'
import { isVariantOption } from './variant.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class ValibotUnion extends TsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  /** The key `v.variant` switches on, as core's `TypeSystemUnion` holds it. */
  discriminator: Maybe<string>
  /** `v.variant` when every member can be its option, or else `v.union`. */
  content: ValibotVariant | ValibotPlainUnion
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    modifiers,
    schema
  }: ValibotUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.members = schema.members.map(member => {
      return toValibotValue({ destinationPath, schema: member, required: true, context })
    })

    // See `isVariantOption`. With a member valibot does not type as an
    // option, the union renders `v.union`, which accepts the same values.
    const key = schema.discriminator.map(({ propertyName }) =>
      this.members.every(member => isVariantOption(member, propertyName)) ? propertyName : nothing
    )
    const members = new List(this.members)

    this.discriminator = key
    this.content = key
      .map(key => new ValibotVariant({ context, key, members }))
      .valueOrElse(() => new ValibotPlainUnion({ context, members }))
    this.modifiers = modifiers

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    return applyModifiers(`${this.content}`, this.modifiers)
  }
}

type ValibotVariantArgs = {
  context: GenerateContextType
  /** The property that says which member a value is. */
  key: string
  members: List<TypeSystemValue>
}

/** A union that reads the member from a key: `v.variant('type', [cat, dog])`. */
class ValibotVariant extends SnippetBase {
  key: string
  members: List<TypeSystemValue>

  constructor({ context, key, members }: ValibotVariantArgs) {
    super({ context })

    this.key = key
    this.members = members
  }

  override toString(): string {
    return `v.variant(${toStringLiteral(this.key)}, [${this.members}])`
  }
}

type ValibotPlainUnionArgs = {
  context: GenerateContextType
  members: List<TypeSystemValue>
}

/** A union that tries each member: `v.union([v.string(), v.number()])`. */
class ValibotPlainUnion extends SnippetBase {
  members: List<TypeSystemValue>

  constructor({ context, members }: ValibotPlainUnionArgs) {
    super({ context })

    this.members = members
  }

  override toString(): string {
    return `v.union([${this.members}])`
  }
}
