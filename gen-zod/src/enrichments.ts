import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'
import { sanitizeIdentifier } from '@skmtc/lang-typescript'

/**
 * Generator-scoped, at `skmtc.config.json#settings.enrichments[id]._generator`:
 *
 * - `applyDefaults`: render a schema's `default` as `.default(value)`. Off
 *   unless set, and the output is then as it was before the setting. The
 *   key is optional on the input of the schema and always present on its
 *   output, so `z.infer` is narrower than gen-typescript's type, which
 *   stays as it is. Where each key with a default is optional, the type
 *   equals `z.input`.
 */
export const generatorSchema = setting(
  v.object({
    applyDefaults: setting(
      v.pipe(
        v.boolean(),
        v.description(
          'With `true`, a schema that has a `default` in the API document gets `.default(value)`, or `.prefault(value)` for an object or an array. A schema in a cycle gets no default. A key with a default is then optional in `z.input` and always present in `z.infer`. The default is `false`.'
        )
      )
    )
  })
)

/**
 * Subject-scoped, at `skmtc.config.json#settings.enrichments[id][model][variant]`,
 * where `model` is a component's name, or a whole pointer
 * (`#/components/schemas/A/properties/disk`) with no percent escapes:
 * `#/paths/~1x~1{id}/…`, not `#/paths/~1x~1%7Bid%7D/…`:
 *
 * - `name`: the model's identifier, in place of the one made from `refName`.
 *   The second of two models whose default names are the same gets a
 *   counter (`settings.generate.deduplicate`); name one of them here.
 */
export const subjectSchema = setting(
  v.object({
    name: setting(
      v.pipe(
        v.string(),
        v.check(
          name => sanitizeIdentifier(name) === name,
          issue => `gen-zod: name '${issue.input}' is not a valid identifier`
        ),
        v.description(
          'The name of the Zod schema of this model. The file of the model gets the same name. The default is the name of the model in camel case, for example `orderItem`. The second of two models with the same name gets a counter, for example `orderItem2`. Set a name here to choose it yourself.'
        )
      )
    )
  })
)

export const enrichmentSchema = v.object({
  subject: subjectSchema,
  generator: generatorSchema,
  stack: v.undefined()
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = () => enrichmentSchema
