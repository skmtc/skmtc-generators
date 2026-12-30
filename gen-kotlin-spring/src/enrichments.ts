import * as v from 'valibot'
import { setting } from '@skmtc/core/setting'
import { isKtIdentifierName, ktHardKeywords } from '@skmtc/lang-kotlin'

/** Every dotted segment is a valid, non-keyword Kotlin package part. */
const isKotlinPackage = (value: string): boolean =>
  value.split('.').every(segment => isKtIdentifierName(segment) && !ktHardKeywords.has(segment))

/**
 * One or more `/`-led segments of unreserved URL characters — `/api`,
 * `/api/v2`. No trailing slash (it would double the separator against the
 * method mapping), and no empty segment.
 *
 * The value is interpolated into a Kotlin string literal, so the character
 * set is the validation: a `\"` would close the literal early and a
 * `" , path = "` would land a second named argument on `@RequestMapping`,
 * quietly mapping the controller somewhere else.
 */
const isRoutePrefix = (value: string): boolean => /^(?:\/[\w\-.~%]+)+$/.test(value)

/**
 * The subject-scoped leaf — the per-operation method rename (spec 28):
 * `enrichments[id][path][method].main.serviceMethodName` renames BOTH the
 * service-seam signature and the controller delegation in lockstep.
 */
export const springOperationSchema = setting(
  v.object({
    serviceMethodName: setting(
      v.pipe(
        v.string(),
        v.description(
          'The name of the method of this operation in the service interface. The controller calls the method by the same name. The default is the HTTP method and the path in camel case, for example `getCustomersId`.'
        )
      )
    )
  })
)

/** What a run without `basePackage` reports, so the setting is named. */
const basePackageRequired =
  'gen-kotlin-spring needs _generator.basePackage, the Kotlin package the <Tag>Api and ApiError files are written to, e.g. "com.acme.api"'

/**
 * The `generator`-scope config (`skmtc.config.json#settings.enrichments[id]._generator`):
 * `basePackage` (REQUIRED, validated) is where the `<Tag>Api` + `ApiError`
 * files land. May equal or differ from gen-kotlin's basePackage.
 * `emitServiceImplementations` (optional, off when absent) adds the
 * `Default<Tag>Service` scaffolds. `routePrefix` (optional) prefixes
 * every route.
 */
export const generatorConfigSchema = v.object({
  basePackage: v.pipe(
    v.string(basePackageRequired),
    v.check(
      isKotlinPackage,
      'gen-kotlin-spring: basePackage must be a dot-separated Kotlin package name'
    ),
    v.description(
      'Required. The Kotlin package of the generated `<Tag>Api` and `ApiError` files, for example `com.acme.api`. It can be the same package as the models or a different one. There is no default.'
    )
  ),
  /**
   * The path every route hangs under, rendered as a class-level
   * `@RequestMapping` on each controller — `/api` for a service whose
   * operations answer at `/api/customers`.
   *
   * Named `routePrefix`, not `basePath`: `skmtc.config.json` already spends
   * `settings.basePath` on the filesystem root the generated files land
   * under, and the two would sit in one file meaning different things.
   *
   * Stated rather than read from the document's `servers`: that URL says
   * where the API is hosted today, which is a deployment fact and needn't
   * be where this service will run. Asking also avoids guessing between
   * several servers, resolving server variables, and deciding what an
   * unparseable URL means — none of which the document settles.
   *
   * Absent means no prefix, which is right for the common document whose
   * server URL carries no path.
   */
  routePrefix: setting(
    v.pipe(
      v.string(),
      v.check(
        isRoutePrefix,
        'gen-kotlin-spring: routePrefix must be `/`-led path segments, e.g. `/api` — no trailing slash'
      ),
      v.description(
        'A path in front of each route, for example `/api`. Each controller gets a class-level `@RequestMapping` with this path. Start it with `/` and do not end it with `/`. The default is no prefix.'
      )
    )
  ),
  /**
   * Emit a `Default<Tag>Service` scaffold beside each `<Tag>Api` — every
   * method throwing 501 — so a large document's implementations do not
   * have to be typed out by hand. OFF by default: the file is a starting
   * point for hand-written code, and turning it on for a project that
   * already has implementations would add a second bean per interface.
   * Copy a scaffold out, and turn this off, before writing logic into it.
   *
   * The parsed value is a `Maybe`, and `nothing` reads as off.
   */
  emitServiceImplementations: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the generator writes a `Default<Tag>Service` class next to each `<Tag>Api`, and each method of the class throws a 501 error. Copy the class out and set this to `false` before you write logic in it. The default is `false`.'
      )
    )
  )
}, basePackageRequired)

export type GeneratorConfig = v.InferOutput<typeof generatorConfigSchema>

/**
 * The three-scope enrichment umbrella (core 0.11 three-tier model).
 * `subject` is the per-operation method rename; `generator` carries the
 * run-constant basePackage; `stack` is unused.
 *
 * Each method projection reads the subject rename from its
 * `ContentSettings`; the entry transform reads `generator` via
 * `toGeneratorEnrichment(context, …)`.
 */
export const enrichmentSchema = v.object({
  subject: springOperationSchema,
  generator: generatorConfigSchema,
  stack: v.undefined()
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>
export const toEnrichmentSchema = () => enrichmentSchema
