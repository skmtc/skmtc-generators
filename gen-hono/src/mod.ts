import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { Method } from '@skmtc/core/Method'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { zodProjections } from '@skmtc/gen-zod'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { HandlerInput } from './HandlerInput.ts'
import { HandlerName } from './HandlerName.ts'
import { HandlerResult } from './HandlerResult.ts'
import { HandlerType } from './HandlerType.ts'
import { HonoApp } from './HonoApp.ts'
import { HonoRoute } from './HonoRoute.ts'
import { isExactStatus } from './status.ts'

/** The methods Hono has a route method for. */
const honoMethods: readonly Method[] = ['get', 'post', 'put', 'delete', 'patch', 'options']

/**
 * Every projection class gen-hono can insert: its own, and gen-zod's, for the
 * schemas of an operation.
 */
export const honoProjections: readonly DeclaredProjection[] = [
  HonoRoute,
  HandlerType,
  HandlerInput,
  HandlerResult,
  ...zodProjections,
]

/**
 * `gen-hono` writes a Hono server. Each operation is one route, in
 * `@/routes/<resource>/<name>.generated.ts`: it checks the request against
 * the document, calls a hand-written handler, and serves the response the
 * handler returns, checked against the document too. `@/routes/app.generated.ts`
 * mounts every route.
 */
export const honoEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: honoProjections,
  // A route answers with the statuses its operation names, so an operation
  // that names none (only `default` or a range) has nothing to serve.
  isSupported({ operation }) {
    return honoMethods.includes(operation.method) &&
      Object.keys(operation.responses).some(isExactStatus)
  },
  transform({ context, operation, variant }) {
    const app = context.insert({ projection: HonoApp })

    const { counter } = context.toOperationContentSettings({
      projection: HandlerName,
      operation,
      variant,
    })

    app.toValue().insert({ projection: HonoRoute, operation, variant, options: { counter } })
  },
})
