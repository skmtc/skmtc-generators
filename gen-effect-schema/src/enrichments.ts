import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'
import { sanitizeIdentifier } from '@skmtc/lang-typescript'

/**
 * Generator-scoped, at `skmtc.config.json#settings.enrichments[id]._generator`:
 *
 * - `defaults`: render a schema's `default` as a decoding default. Off
 *   unless set: some published documents carry defaults that are not
 *   values of their own schema (`{}` on a struct with a required key,
 *   `["web"]` on a list of objects), and such a document is usually only
 *   decoded, never built from.
 */
export const generatorSchema = setting(
  v.object({
    defaults: setting(
      v.pipe(
        v.boolean(),
        v.description(
          'With `true`, a schema that has a `default` in the API document uses that default when it decodes a value. Set it only when each default in the document is a valid value of its own schema. The default is `false`.',
        ),
      ),
    ),
  }),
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
          issue => `gen-effect-schema: name '${issue.input}' is not a valid identifier`
        ),
        v.description(
          'The name of the Effect schema of this model. The file of the model gets the same name, with a lowercase first letter. The default is the name of the model in Pascal case, for example `OrderItem`. The second of two models with the same name gets a counter, for example `OrderItem2`. Set a name here to choose it yourself.'
        )
      )
    )
  })
)

// The coerced reading of a model is asked for by the caller through the
// projection's options (see options.ts), not configured per subject.
export const effectEnrichmentSchema = v.object({
  subject: subjectSchema,
  generator: generatorSchema,
  stack: v.undefined(),
})

export type EnrichmentSchema = v.InferOutput<typeof effectEnrichmentSchema>

export const toEnrichmentSchema = () => effectEnrichmentSchema
