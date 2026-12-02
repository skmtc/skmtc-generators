import { PyList, PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toTypedDictType } from './TypedDict.ts'
import { applyModifiers } from './modifiers.ts'

type TypedDictUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  members: (OasSchema | OasRef<'schema'>)[]
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A `oneOf` or an `anyOf`: `CatTypedDict | DogTypedDict`. */
export class TypedDictUnion extends PySnippet {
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
    }: TypedDictUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.members = members.map((member) =>
      toTypedDictType({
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
