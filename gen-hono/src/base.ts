import { camelCase, capitalize, decapitalize } from '@skmtc/core/strings'
import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import {
  sanitizeIdentifier,
  toTsIndexBase,
  toTsOasOperationProjectionBase,
  toTsParamsProjectionBase,
} from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { HonoRoute } from './HonoRoute.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The folder every generated file is written to, and where the hand-written
 * files beside them are read from. A clone that writes elsewhere changes this
 * one constant.
 */
export const ROUTES_ROOT = '@/routes'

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

/** What says which handler a route calls. */
type RunHandlerNameArgs = {
  operation: OasOperation
  /** The counter that the engine gave the route: `settings.counter`. */
  counter: number | undefined
}

/**
 * The hand-written handler of an operation in the run. It is not a
 * definition, so it has the counter of the route that calls it:
 * `getApiItemsRoute2` calls `getApiItems2`.
 */
export const toRunHandlerName = ({ operation, counter }: RunHandlerNameArgs): string =>
  `${toHandlerName(operation)}${counter ?? ''}`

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
export const toInputSchemaName = (handlerName: string, key: string): string =>
  `${handlerName}${capitalize(key)}`

// The app that mounts the route of each operation. An Index has no subject:
// there is one app, so it has no params, and its name and its file are fixed.
// It holds routes and nothing else.
export const HonoAppBase = toTsIndexBase<HonoRoute>({
  id: denoJson.name,

  toIdentifierName: () => 'app',

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(`${ROUTES_ROOT}/app.generated.ts`),
})

/** What says which part of which request a schema is for. */
export type InputSchemaParams = {
  /** The handler of the operation in the run: `getApiUsersId`. */
  handlerName: string
  /** The key of the handler's input that holds the checked value. */
  key: string
  schema: OasSchema | OasRef<'schema'>
  /** The file of the route. */
  exportPath: WorkspacePath
}

// The schema of one part of a request. An operation has one for each part
// that arrives as text, so its params say which part it is.
export const InputSchemaBase = toTsParamsProjectionBase<InputSchemaParams>({
  id: denoJson.name,

  toIdentifierName: ({ params }) => toInputSchemaName(params.handlerName, params.key),

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ params }) => params.exportPath,
})

export const HonoBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // One Hono instance for each operation: `getApiUsersIdRoute`.
  toIdentifierName({ operation, variant }): string {
    return withVariant(`${toHandlerName(operation)}Route`, variant)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name.
  toExportPath({ operation, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ operation, enrichments, variant })

    return toWorkspacePath(`${ROUTES_ROOT}/${toResource(operation)}/${name}.generated.ts`)
  },
})
