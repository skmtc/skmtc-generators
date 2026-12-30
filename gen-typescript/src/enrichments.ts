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
 *   Two models whose default names are the same fail the run with
 *   `Registered definition mismatch`; name one of them here. A reserved word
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
