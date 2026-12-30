import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { Method } from '@skmtc/core/Method'
import { typescriptProjections } from '@skmtc/gen-typescript'
import { MockRoute } from './MockRoute.ts'
import { MockRoutesList } from './MockRoutesList.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The methods MSW's `http` namespace has a handler for. */
const mswMethods: readonly Method[] = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch']

export const MswEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,

  toEnrichmentSchema,

  // gen-typescript's are here because a mock's type is rendered with `toTsValue`.
  // The list has no subject, so it is not here.
  projections: [MockRoute, ...typescriptProjections],

  isSupported({ operation }) {
    return mswMethods.includes(operation.method)
  },

  transform: ({ context, operation }) => {
    const route = context.insert({ projection: MockRoute, operation }).toName()

    context.insert({ projection: MockRoutesList }).toValue().add(route)
  }
})
