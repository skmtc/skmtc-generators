import { setting } from '@skmtc/core/setting'
import * as v from 'valibot'

/**
 * The environment variables of one security scheme, where the default names
 * do not fit. Only the keys of the scheme's kind are read.
 */
const authOverrideSchema = v.object({
  env: setting(
    v.pipe(
      v.string(),
      v.description(
        'The environment variable of a bearer token, OAuth 2, OpenID Connect or an API key. The default is `<PREFIX>_TOKEN`, or `<PREFIX>_API_KEY` for an API key.',
      ),
    ),
  ),
  usernameEnv: setting(
    v.pipe(
      v.string(),
      v.description('The environment variable of the user name of HTTP basic. The default is `<PREFIX>_USERNAME`.'),
    ),
  ),
  passwordEnv: setting(
    v.pipe(
      v.string(),
      v.description('The environment variable of the password of HTTP basic. The default is `<PREFIX>_PASSWORD`.'),
    ),
  ),
})

export type AuthOverride = v.InferOutput<typeof authOverrideSchema>

/** An override that names no variable. */
export const NO_AUTH_OVERRIDE: AuthOverride = v.parse(authOverrideSchema, {})

/** The settings for the whole SDK, under `_generator` in `skmtc.config.json`. */
export const generatorEnrichmentSchema = setting(
  v.object({
    envPrefix: setting(
      v.pipe(
        v.string(),
        v.description(
          'The start of the name of each environment variable that the SDK reads, for example `ACME` gives `ACME_TOKEN`. The default is the title of the API document in upper snake case.',
        ),
      ),
    ),
    auth: setting(
      v.pipe(
        v.record(
          v.string(),
          authOverrideSchema,
        ),
        v.description(
          'The environment variables of a security scheme, where the default names do not fit. The key is the name of the scheme under `components.securitySchemes`.',
        ),
      ),
    ),
    security: setting(
      v.pipe(
        v.array(v.array(v.string())),
        v.description(
          'Replaces the `security` of the API document and of each operation. Each item is one alternative: a list of scheme names that are sent together.',
        ),
      ),
    ),
  }),
)

const enrichmentSchema = v.object({
  subject: v.undefined(),
  generator: generatorEnrichmentSchema,
  stack: v.undefined(),
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = (): typeof enrichmentSchema => enrichmentSchema
