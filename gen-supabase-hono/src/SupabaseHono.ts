import { List } from '@skmtc/core/List'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { SupabaseHonoBase, type SegmentParams } from './base.ts'
import { SupabaseRoute } from './SupabaseRoute.ts'

export class SupabaseHono extends SupabaseHonoBase {
  /** The HTTP methods of the routes, each once. */
  methodNames: string[] = []
  /** The routes, in the order that the operations arrive. */
  routeItems: SupabaseRoute[] = []
  methods: List<string>
  routes: List<SupabaseRoute>
  constructor(args: ParamsProjectionConstructorArgs<SegmentParams>) {
    super(args)

    // A list reads its items when it renders, so each one has what `append` adds.
    this.methods = new List(this.methodNames)
    this.routes = new List(this.routeItems, '\n')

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

    if (!this.methodNames.includes(method)) {
      this.methodNames.push(method)
    }

    this.routeItems.push(
      new SupabaseRoute({
        context: this.context,
        operation,
        segment: this.params.segment,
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
    allowMethods: [${this.methods}],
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
