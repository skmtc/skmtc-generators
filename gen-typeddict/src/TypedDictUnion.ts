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
