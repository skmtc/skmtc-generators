import {
  PyCall,
  PyKeywordArgument,
  PyList,
  PySnippet,
  PySubscript,
  toStringLiteral,
} from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasDiscriminator,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toFieldName } from './base.ts'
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

export class PydanticUnion extends PySnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  discriminator: string | undefined
  modifiers: Modifiers
  annotation: PyList<TypeSystemValue> | DiscriminatedUnion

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

    const union = PyList.toUnion(this.members)

    this.annotation = discriminator === undefined
      ? union
      : new DiscriminatedUnion({
        context,
        destinationPath,
        union,
        propertyName: discriminator.propertyName,
      })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

type DiscriminatedUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  union: PyList<TypeSystemValue>
  propertyName: string
}

/**
 * A union that pydantic resolves by one field:
 * `Annotated[Cat | Dog, Field(discriminator="kind")]`.
 */
class DiscriminatedUnion extends PySnippet {
  annotation: PySubscript

  constructor(
    { context, destinationPath, union, propertyName }: DiscriminatedUnionArgs,
  ) {
    super({ context })

    this.annotation = new PySubscript({
      value: 'Annotated',
      items: [
        union,
        new PyCall({
          callee: 'Field',
          args: [
            new PyKeywordArgument({
              name: 'discriminator',
              value: toStringLiteral(toFieldName(propertyName)),
            }),
          ],
        }),
      ],
    })

    this.register({
      imports: { typing: ['Annotated'], pydantic: ['Field'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
