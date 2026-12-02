import type { OasIntersection } from '@skmtc/core/OasIntersection'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyValueModifiers } from './applyModifiers.ts'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'

type ArktypeIntersectionArgs = {
  schema: OasIntersection
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

export class ArktypeIntersection extends TsSnippet {
  type = 'intersection' as const
  // An intersection holds a ref, which string syntax cannot spell (see
  // ArktypeRef), so it is a definition value.
  stringSyntax = undefined
  atomicStringSyntax = undefined
  members: ArktypeValue[]
  modifiers: Modifiers

  constructor({ context, modifiers, destinationPath, generatorKey, schema }: ArktypeIntersectionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.members = schema.members.map(member =>
      toArktypeValue({
        schema: member,
        required: true,
        destinationPath,
        context
      })
    )
  }

  override toString(): string {
    // Arktype's intersection tuple is binary, as its union tuple is (see
    // ArktypeUnion), so members fold left into nested pairs.
    const folded = this.members.map(member => `${member}`).reduce((left, right) => `[${left}, "&", ${right}]`)

    return applyValueModifiers(folded, this.modifiers)
  }
}
