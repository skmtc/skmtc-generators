import type { Enrichments } from '@skmtc/core/Enrichments'
import * as v from 'valibot'

/**
 * The environment variables of one security scheme, where the default names
 * do not fit. Only the keys of the scheme's kind are read.
 */
export type AuthOverride = {
  /** A bearer token, OAuth 2, OpenID Connect or an API key. */
  env?: string
  /** HTTP basic. */
  usernameEnv?: string
  /** HTTP basic. */
  passwordEnv?: string
}

/** The settings for the whole SDK, under `_generator` in `skmtc.config.json`. */
export type GeneratorEnrichment = {
  /** `<PREFIX>` of every environment variable the SDK reads. Without it, `info.title` in upper snake case. */
  envPrefix?: string
  /** By scheme name under `components.securitySchemes`. */
  auth?: Record<string, AuthOverride>
  /**
   * Replaces the `security` of the document and of every operation:
   * alternatives, each a list of scheme names that are sent together.
   */
  security?: string[][]
} | undefined

export const generatorEnrichmentSchema: v.GenericSchema<GeneratorEnrichment> = v.optional(
  v.object({
    envPrefix: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'The start of the name of each environment variable that the SDK reads, for example `ACME` gives `ACME_TOKEN`. The default is the title of the API document in upper snake case.',
        ),
      ),
    ),
    auth: v.optional(
      v.pipe(
        v.record(
          v.string(),
          v.object({
            env: v.optional(
              v.pipe(
                v.string(),
                v.description(
                  'The environment variable of a bearer token, OAuth 2, OpenID Connect or an API key. The default is `<PREFIX>_TOKEN`, or `<PREFIX>_API_KEY` for an API key.',
                ),
              ),
            ),
            usernameEnv: v.optional(
              v.pipe(
                v.string(),
                v.description('The environment variable of the user name of HTTP basic. The default is `<PREFIX>_USERNAME`.'),
              ),
            ),
            passwordEnv: v.optional(
              v.pipe(
                v.string(),
                v.description('The environment variable of the password of HTTP basic. The default is `<PREFIX>_PASSWORD`.'),
              ),
            ),
          }),
        ),
        v.description(
          'The environment variables of a security scheme, where the default names do not fit. The key is the name of the scheme under `components.securitySchemes`.',
        ),
      ),
    ),
    security: v.optional(
      v.pipe(
        v.array(v.array(v.string())),
        v.description(
          'Replaces the `security` of the API document and of each operation. Each item is one alternative: a list of scheme names that are sent together.',
        ),
      ),
    ),
  }),
)

export type EnrichmentSchema = Enrichments<undefined, GeneratorEnrichment>

const enrichmentSchema: v.GenericSchema<EnrichmentSchema> = v.object({
  subject: v.undefined(),
  generator: generatorEnrichmentSchema,
  stack: v.undefined(),
})

export const toEnrichmentSchema = (): v.GenericSchema<EnrichmentSchema> => enrichmentSchema
