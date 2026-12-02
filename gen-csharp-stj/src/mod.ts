import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import { CsStjDeclarationKind, GENERATOR_ID } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { CsStjProjection } from './CsStjProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const csStjProjections: readonly DeclaredProjection[] = [
  CsStjProjection,
]

export const csStjEntry = toModelEntry<EnrichmentSchema>({
  id: GENERATOR_ID,
  toEnrichmentSchema,
  projections: csStjProjections,
  // A component is a model when C# has a declaration for it: a record
  // for an object with properties, an enum for a string with an `enum`.
  // C# has no second name for a type that the compiled assembly keeps, so
  // every other component (a string, a number, an array, a map, a union)
  // gets no file, and each use of it writes its type: `string`,
  // `IReadOnlyList<Pet>`. `CsStjDeclarationKind` has the rule, and the
  // router reads it too, to know which of the two a `$ref` is.
  isSupported({ context, ref }) {
    const { kind } = new CsStjDeclarationKind(context.resolveSchemaRefOnce(ref))

    return kind !== undefined
  },
  transform({ context, ref }) {
    context.insertModel(CsStjProjection, ref)
  },
})
