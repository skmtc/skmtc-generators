import { camelCase, capitalize, decapitalize } from '@skmtc/core/strings'
import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { sanitizeIdentifier, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

/**
 * The folder every generated file is written to, and where the hand-written
 * files beside them are read from. A clone that writes elsewhere changes this
 * one constant.
 */
export const ROUTES_ROOT = '@/routes'

/** The app that mounts every resource's routes. */
export const APP_PATH = `${ROUTES_ROOT}/app.generated.ts`

export const APP_NAME = 'app'

/**
 * The hand-written module with what the document cannot state: the Hono
 * environment (`AppEnv`), how a security requirement is checked (`authorize`)
 * and what a refused request answers with (`invalid`).
 */
export const DEPS_PATH = `${ROUTES_ROOT}/deps.ts`

/**
 * The resource an operation belongs to: the first segment of its path that
 * has a letter or a digit, so `/-/ping` is in `ping`. A path with no such
 * segment (`/`) has none to name, so it lands in `root`. It names a
 * folder and a file, never an identifier.
 */
export const toResource = ({ path }: Pick<OasOperation, 'path'>): string =>
  path.split('/').map((segment) => camelCase(segment)).find(Boolean) ?? 'root'

/** The hand-written module with the handlers of one resource. */
export const toHandlersPath = (operation: OasOperation): string =>
  `${ROUTES_ROOT}/handlers/${toResource(operation)}.ts`

/**
 * The hand-written handler of an operation. Method + path, never
 * operationId: `GET /users/{id}` is `getApiUsersId`.
 */
export const toHandlerName = (operation: OasOperation): string =>
  sanitizeIdentifier(decapitalize(toEndpointName(operation)))

/** The type of the one argument a handler takes. */
export const toInputName = (operation: OasOperation): string =>
  `${capitalize(toHandlerName(operation))}Input`

/** The union of the responses a handler may return. */
export const toResultName = (operation: OasOperation): string =>
  `${capitalize(toHandlerName(operation))}Result`

/** The type a hand-written handler is declared with. */
export const toHandlerTypeName = (operation: OasOperation): string =>
  `${capitalize(toHandlerName(operation))}Handler`

/** The schema of one validated part of the request: `getApiUsersIdParams`. */
export const toInputSchemaName = (operation: OasOperation, key: string): string =>
  `${toHandlerName(operation)}${capitalize(key)}`

/** The schema of the body one status answers with: `getApiUsersIdResponse200`. */
export const toResponseSchemaName = (operation: OasOperation, status: string): string =>
  `${toHandlerName(operation)}Response${status}`

export const HonoBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // One Hono instance for each operation: `getApiUsersIdRoute`.
  toIdentifierName({ operation, variant }): string {
    return withVariant(`${toHandlerName(operation)}Route`, variant)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name.
  toExportPath({ operation, enrichments, variant }): string {
    const name = this.toIdentifierName({ operation, enrichments, variant })

    return `${ROUTES_ROOT}/${toResource(operation)}/${name}.generated.ts`
  },
})
