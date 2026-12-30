import { List } from '@skmtc/core/List'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ExpressAppBase, type SegmentParams } from './base.ts'
import { ExpressRoute } from './ExpressRoute.ts'

export class ExpressApp extends ExpressAppBase {
  /** The HTTP methods of the routes, each once. */
  methodNames: string[] = []
  /** The routes, in the order that the operations arrive. */
  routeItems: ExpressRoute[] = []
  methods: List<string>
  routes: List<ExpressRoute>

  constructor(args: ParamsProjectionConstructorArgs<SegmentParams>) {
    super(args)

    // A list reads its items when it renders, so each one has what `append` adds.
    this.methods = new List(this.methodNames)
    this.routes = new List(this.routeItems, '\n')

    // Register imports needed across all routes
    this.register({
      imports: {
        express: ['Router', 'Request', 'Response', 'NextFunction']
      }
    })
  }

  append(operation: OasOperation) {
    const method = `'${operation.method.toUpperCase()}'`

    if (!this.methodNames.includes(method)) {
      this.methodNames.push(method)
    }

    this.routeItems.push(
      new ExpressRoute({
        context: this.context,
        operation,
        segment: this.params.segment,
        destinationPath: this.settings.exportPath
      })
    )
  }

  override toString(): string {
    return `Router()

${this.routes}
`
  }
}
