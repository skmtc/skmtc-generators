import { List, type ListArray, type ListLines } from '@skmtc/lang-typescript'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { SupabaseHonoBase } from './base.ts'
import { SupabaseRoute } from './SupabaseRoute.ts'
import type { EnrichmentSchema } from './enrichments.ts'

export class SupabaseHono extends SupabaseHonoBase {
  methods: ListArray<string>
  routes: ListLines<SupabaseRoute>
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.methods = List.toArray([])
    this.routes = List.toLines([])

    this.register({
      imports: {
        hono: ['Hono'],
        'hono/cors': ['cors'],
        '@hono/sentry': ['sentry']
      }
    })
  }

  append(operation: OasOperation) {
    const method = `'${operation.method.toUpperCase()}'`

    if (!this.methods.values.includes(method)) {
      this.methods.values.push(method)
    }

    this.routes.values.push(
      new SupabaseRoute({
        context: this.context,
        operation,
        destinationPath: this.settings.exportPath
      })
    )
  }

  override toString(): string {
    return `new Hono()

app.use(
  '*',
  sentry({
    dsn: Deno.env.get('SENTRY_DSN_SUPABASE'),
    tracesSampleRate: 1.0
  })
)

app.onError((error, c) => {
  console.log('ERROR', error)
  
  c.get('sentry').captureException(error)

  return c.json({ message: 'Internal server error' }, 500)
})

app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ${this.methods},
    maxAge: 600,
    allowHeaders: [
      'authorization',
      'x-client-info',
      'apikey',
      'sentry-trace',
      'baggage',
      'content-type'
    ]
  })
)

${this.routes}
`
  }
}
