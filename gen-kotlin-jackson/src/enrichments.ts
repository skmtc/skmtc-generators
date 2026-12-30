import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'
import { isKtIdentifierName, ktHardKeywords } from '@skmtc/lang-kotlin'

/** Every dotted segment is a valid, non-keyword Kotlin package part. */
const isKotlinPackage = (value: string): boolean =>
  value.split('.').every((segment) => isKtIdentifierName(segment) && !ktHardKeywords.has(segment))

/** What a run without `basePackage` reports, so the setting is named. */
const basePackageRequired =
  'gen-kotlin-jackson needs _generator.basePackage, the Kotlin package every model is written to, e.g. "com.acme.api"'

/**
 * The `generator`-scope config (`skmtc.config.json#settings.enrichments[id]._generator`):
 * `basePackage` (REQUIRED, validated, no default) is the Kotlin package
 * every model lands in. A
 * placeholder default would ship reserved-for-documentation space
 * (`com.example.*`) into consumer code, so there is none: configuring
 * the package is part of adopting the generator (the same policy as
 * gen-kotlin-spring's own basePackage).
 */
export const generatorConfigSchema = v.object({
  basePackage: v.pipe(
    v.string(basePackageRequired),
    v.check(
      isKotlinPackage,
      'gen-kotlin-jackson: basePackage must be a dot-separated Kotlin package name',
    ),
    v.description(
      'Required. The Kotlin package of each generated model, for example `com.acme.api`. The folders of the generated files follow the package. There is no default.',
    ),
  ),
}, basePackageRequired)

export type GeneratorConfig = v.InferOutput<typeof generatorConfigSchema>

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
          name => isKtIdentifierName(name) && !ktHardKeywords.has(name),
          issue => `gen-kotlin-jackson: name '${issue.input}' is not a valid identifier`
        ),
        v.description(
          'The name of the Kotlin class, sealed interface, enum or type alias of this model. The file of the model gets the same name. The default is made from the name of the model in the API document. The second of two models with the same name gets a counter, for example `OrderItem2`. Set a name here to choose it yourself.'
        )
      )
    )
  })
)

/**
 * SLOT(enrichments): the three-scope umbrella: `generator`, and each
 * model's `subject`. Must stay a
 * FUNCTION returning the schema.
 */
export const enrichmentSchema = v.object({
  subject: subjectSchema,
  generator: generatorConfigSchema,
  stack: v.undefined(),
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = () => enrichmentSchema
