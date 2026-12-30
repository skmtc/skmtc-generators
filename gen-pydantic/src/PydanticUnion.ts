import { List } from '@skmtc/core/List'
import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toPydanticType } from './Pydantic.ts'
import { applyModifiers } from './modifiers.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type PydanticUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  members: (OasSchema | OasRef<'schema'>)[]
  schema: OasSchema | OasRef<'schema'>
  discriminator: Maybe<OasDiscriminator>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `Cat | Dog`.
 *
 * pydantic finds the member that a value matches. Its stricter form,
 * `Field(discriminator="kind")`, is not written: it fails at import
 * unless every member is a model whose discriminator is a `Literal`,
 * which a document does not promise. The OpenAI document has 84 unions
 * that break that rule.
 */
export class PydanticUnion extends PySnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  // Part of the TypeSystemUnion contract that peers read: `nothing` for none.
  discriminator: Maybe<string>
  modifiers: Modifiers
  union: List<TypeSystemValue>

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      members,
      discriminator,
      modifiers,
      schema,
    }: PydanticUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.members = members.map((member) =>
      toPydanticType({
        destinationPath,
        schema: member,
        required: true,
        context,
      })
    )

    this.discriminator = discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers
    this.union = new List(this.members, ' | ')
  }

  override toString(): string {
    return applyModifiers(this.union, this.modifiers)
  }
}
