import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'
import { sanitize } from '@skmtc/lang-typescript'

/**
 * Subject-scoped, at `skmtc.config.json#settings.enrichments[id][model][variant]`,
 * where `model` is a component's name, or a whole pointer
 * (`#/components/schemas/A/properties/disk`) with no percent escapes:
 * `#/paths/~1x~1{id}/…`, not `#/paths/~1x~1%7Bid%7D/…`:
 *
 * - `name`: the model's identifier, in place of the one made from `refName`.
 *   The second of two models whose default names are the same gets a
 *   counter (`settings.generate.deduplicate`); name one of them here. A reserved word
 *   such as `class`, or a built-in type name such as `string`, fails the run.
 */
export const subjectSchema = setting(
  v.object({
    name: setting(
      v.pipe(
        v.string(),
        v.check(
          name => sanitize(name, { type: 'type' }).name === name,
          issue => `gen-typescript: name '${issue.input}' is not a valid identifier`
        ),
        v.description(
          'The name of the TypeScript type of this model. The file of the model gets the same name, with a lowercase first letter. The default is the name of the model in Pascal case, for example `OrderItem`. The second of two models with the same name gets a counter, for example `OrderItem2`. Set a name here to choose it yourself.'
        )
      )
    )
  })
)

export const enrichmentSchema = v.object({
  subject: subjectSchema,
  generator: v.undefined(),
  stack: v.undefined()
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = () => enrichmentSchema
