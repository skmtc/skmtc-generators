import { Maybe } from '@skmtc/core/Nothing'
import type { OasSecurityScheme } from '@skmtc/core/OasSecurityScheme'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorEnrichment } from '@skmtc/core/readEnrichments'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import invariant from 'tiny-invariant'
import { match, P } from 'ts-pattern'
import denoJson from '../deno.json' with { type: 'json' }
import { LIB_REQUEST, SdkApiBase, toConstantName } from './base.ts'
import { type AuthOverride, generatorEnrichmentSchema, NO_AUTH_OVERRIDE } from './enrichments.ts'

/** One way to authenticate, as the request base file reads it. */
type AuthShape =
  | { type: 'bearer'; env: string }
  | { type: 'basic'; usernameEnv: string; passwordEnv: string }
  | { type: 'apiKey'; in: 'header' | 'query' | 'cookie'; name: string; env: string }

/** One security scheme of the document, by its name under `components.securitySchemes`. */
type NamedScheme = {
  name: string
  scheme: OasSecurityScheme
}

/** Arguments for {@link ApiDocument}. */
type ApiDocumentArgs = {
  context: GenerateContextType
}

/** What the document and the settings say about the API as a whole. */
export class ApiDocument {
  /** The first server's URL, with the default of each of its variables. `''` with no server. */
  baseUrl: string
  /** `<PREFIX>` of every environment variable: the `envPrefix` setting, else `info.title` in upper snake case. */
  envPrefix: string
  /**
   * Each security scheme and its environment variables, by scheme name. A
   * bearer token, OAuth 2 and OpenID Connect read `<PREFIX>_TOKEN`. Basic
   * reads `<PREFIX>_USERNAME` and `<PREFIX>_PASSWORD`. An API key reads
   * `<PREFIX>_API_KEY`, or `<PREFIX>_<SCHEME>` when there are several. The
   * `auth` setting names a variable in place of its default. A scheme with
   * no way in from the environment is left out.
   */
  auth: Record<string, AuthShape>
  /** The `security` setting. When set, it replaces the `security` of the document and of every operation. */
  securitySetting: Maybe<string[][]>

  constructor({ context }: ApiDocumentArgs) {
    invariant(context.document.type === 'oas', 'gen-sdk reads an OpenAPI document only')

    const document = context.document.value
    const enrichment = toGeneratorEnrichment(context, denoJson.name, generatorEnrichmentSchema)
    const envPrefix = enrichment.map(({ envPrefix }) => envPrefix).valueOrElse(() => toConstantName(document.info.title))
    const overrides: Record<string, AuthOverride> = enrichment.map(({ auth }) => auth).valueOr({})
    const securitySetting = enrichment.map(({ security }) => security)
    const schemes: NamedScheme[] = Object.entries(document.components.securitySchemes).map((
      [name, scheme],
    ) => ({ name, scheme: scheme.resolve() }))
    // With more than one `apiKey` scheme, each needs its own variable.
    const manyApiKeys = schemes.filter(({ scheme }) => scheme.type === 'apiKey').length > 1
    // A scheme name the document does not have would send no credentials, with no sign of why.
    const unknown = [...Object.keys(overrides), ...securitySetting.valueOr([]).flat()]
      .filter((name) => !schemes.some((scheme) => scheme.name === name))

    invariant(
      unknown.length === 0,
      `auth and security name scheme(s) ${
        JSON.stringify([...new Set(unknown)])
      } that are not in components.securitySchemes ${JSON.stringify(schemes.map(({ name }) => name))}`,
    )

    // `{name}` in the URL of a server is a variable of that server. One that the server does not declare stays as it is.
    this.baseUrl = Maybe.fromUndefined(document.servers.at(0))
      .map(({ url, variables }) =>
        url.replaceAll(
          /\{([^{}]+)\}/g,
          (placeholder, name: string) =>
            Maybe.fromUndefined(variables[name]).map((variable) => variable.default).valueOr(placeholder),
        )
      )
      .valueOr('')
    this.envPrefix = envPrefix
    this.auth = Object.fromEntries(schemes.flatMap(({ name, scheme }) => {
      const override = overrides[name] ?? NO_AUTH_OVERRIDE
      const token = override.env.valueOr(`${envPrefix}_TOKEN`)

      return match(scheme)
        .returnType<[string, AuthShape][]>()
        .with({ type: 'http', scheme: P.when((value) => value.toLowerCase() === 'bearer') }, () => [
          [name, { type: 'bearer', env: token }],
        ])
        .with({ type: 'http', scheme: P.when((value) => value.toLowerCase() === 'basic') }, () => [[name, {
          type: 'basic',
          usernameEnv: override.usernameEnv.valueOr(`${envPrefix}_USERNAME`),
          passwordEnv: override.passwordEnv.valueOr(`${envPrefix}_PASSWORD`),
        }]])
        .with({ type: P.union('oauth2', 'openIdConnect') }, () => [[name, { type: 'bearer', env: token }]])
        .with({ type: 'apiKey' }, ({ name: keyName, location }) => [[name, {
          type: 'apiKey',
          in: location,
          name: keyName,
          env: override.env.valueOr(manyApiKeys ? `${envPrefix}_${toConstantName(name)}` : `${envPrefix}_API_KEY`),
        }]])
        // Other HTTP schemes, such as digest, have no way in from the environment.
        .otherwise(() => [])
    }))
    this.securitySetting = securitySetting
  }
}

/**
 * `api` in `@/sdk/api.generated.ts`: the base URL, the environment prefix and
 * every security scheme. It is data that the request base file reads, so it
 * is written as an object literal. The document has one: the first insert
 * builds it, and each later insert finds it.
 */
export class SdkApi extends SdkApiBase {
  baseUrl: string
  envPrefix: string
  auth: ApiDocument['auth']

  constructor(args: ParamsProjectionConstructorArgs) {
    super(args)

    const document = new ApiDocument({ context: args.context })

    this.baseUrl = document.baseUrl
    this.envPrefix = document.envPrefix
    this.auth = document.auth

    this.register({ imports: { [LIB_REQUEST]: [{ name: 'Api', type: 'type' }] } })
  }

  override toString(): string {
    return `${
      JSON.stringify({ baseUrl: this.baseUrl, envPrefix: this.envPrefix, auth: this.auth }, null, 2)
    } satisfies Api`
  }
}
