import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import { register } from '@skmtc/lang-ruby/register'
import denoJson from '../deno.json' with { type: 'json' }
import { RubyDataDeclaration, RubyDataIndexFile } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const rubyDataProjections: readonly DeclaredProjection[] = [
  RubyDataProjection,
]

export const rubyDataEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rubyDataProjections,
  // Ruby declares an object with properties and an enum. It has no name
  // for any other model, and a reference to one is written as its schema is.
  isSupported({ ref, context }) {
    return new RubyDataDeclaration(context.resolveSchemaRefOnce(ref))
      .isSupported
  },
  // Each model gets its file, and a line in the file that names the file
  // of every model.
  transform({ context, ref }) {
    const model = context.insertModel(RubyDataProjection, ref)

    register(context, {
      imports: [{ path: model.toExportPath(), name: model.toName() }],
      destinationPath: new RubyDataIndexFile(context).path,
    })
  },
})
