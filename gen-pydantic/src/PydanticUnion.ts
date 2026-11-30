import { PyList, PySnippet } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasDiscriminator,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toPydanticType } from './Pydantic.ts'
import { applyModifiers } from './modifiers.ts'

type PydanticUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  members: (OasSchema | OasRef<'schema'>)[]
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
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
  // Part of the TypeSystemUnion contract that peers read.
  discriminator: string | undefined
  modifiers: Modifiers
  union: PyList<TypeSystemValue>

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
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.members = members.map((member) =>
      toPydanticType({
        destinationPath,
        schema: member,
        required: true,
        context,
      })
    )

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers
    this.union = PyList.toUnion(this.members)
  }

  override toString(): string {
    return applyModifiers(this.union, this.modifiers)
  }
}
