import type { OasIntersection } from '@skmtc/core/OasIntersection'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyValueModifiers } from './applyModifiers.ts'
import type { ArktypeSyntax } from './ArktypeSyntax.ts'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeIntersectionArgs = {
  schema: OasIntersection
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeIntersection extends TsSnippet {
  type = 'intersection' as const
  // An intersection holds a ref, which string syntax cannot spell (see
  // ArktypeRef), so it is a definition value.
  syntax: Maybe<ArktypeSyntax> = nothing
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
