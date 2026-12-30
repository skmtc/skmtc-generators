import { camelCase } from '@skmtc/core/strings'
import {
  sanitizeIdentifier,
  toTsOasOperationProjectionBase,
  toTsParamsProjectionBase
} from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** The file of every handler, and of the list of them. */
const HANDLERS_PATH = '@/mocks/handlers.generated.ts'

// The list of the handlers. It has no subject and no params: there is one,
// and each operation adds its handler to it.
export const MockRoutesListBase = toTsParamsProjectionBase({
  id: denoJson.name,

  toIdentifierName: () => 'toRoutesList',

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(HANDLERS_PATH)
})

export const MswBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  toIdentifierName({ operation }): string {
    const { method, path } = operation
    const name = `${method}${camelCase(path, { upperFirst: true })}Handler`

    return sanitizeIdentifier(name)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath({ toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(HANDLERS_PATH)
  }
})
