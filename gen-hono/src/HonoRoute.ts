import { List } from '@skmtc/core/List'
import { nothing } from '@skmtc/core/Nothing'
import type { Method } from '@skmtc/core/Method'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { toPathParams, toStringLiteral } from '@skmtc/lang-typescript'
import { Authorize } from './Authorize.ts'
import { DEPS_PATH, HonoBase, type RouteOptions, toRunHandlerName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { HandlerType } from './HandlerType.ts'
import { RouteAction } from './RouteAction.ts'
import { RouteFallback } from './RouteFallback.ts'
import { RouteInputs } from './RouteInputs.ts'
import { RouteResponses } from './RouteResponses.ts'
import { Validator } from './Validator.ts'

/**
 * One operation as a Hono instance with one route:
 * `new Hono<AppEnv>().get('/users/:id', authorize(…), zValidator(…), async (c) => { … })`.
 *
 * Hono takes the path and then a list of handlers. The security gate and the
 * validators run first, so a request the document refuses never reaches the
 * action.
 *
 * The file also holds the schemas of the request and of each response, and
 * the three types the hand-written handler is declared with: `…Input`,
 * `…Result` and `…Handler`. The route reads the schemas when its module
 * loads, so they are inserted here, in the constructor (`RouteInputs`,
 * `RouteResponses` and `RouteFallback` do it), and the file defines them before the route.
 */
export class HonoRoute extends HonoBase {
  method: Method
  path: string
  /**
   * Where the route sorts among the others in the app: its path, with each
   * parameter after every literal. See `HonoApp`.
   */
  order: string
  handlers: List<Authorize | Validator | RouteAction>

  constructor(
    { context, operation, settings, options }: OasOperationProjectionConstructorArgs<
      EnrichmentSchema,
      RouteOptions
    >,
  ) {
    super({ context, operation, settings, options })

    this.method = operation.method
    this.path = operation.path
    this.order = operation.path.replaceAll(/\{[^}]*\}/g, '\uffff')

    const destinationPath = settings.exportPath
    const handlerName = toRunHandlerName({ operation, options })
    const inputs = new RouteInputs({ context, operation, handlerName, destinationPath })
    const responses = new RouteResponses({ context, operation, destinationPath })
    const fallback = new RouteFallback({ context, operation, destinationPath })

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    const requirements = operation.toEffectiveSecurity()

    this.handlers = new List(
      [
        requirements.length > 0
          ? new Authorize({ context, destinationPath, requirements })
          : nothing,
        ...inputs.validated.map(({ target, schemaName }) =>
          new Validator({ context, destinationPath, target, schemaName })
        ),
        new RouteAction({
          context,
          operation,
          handlerName,
          destinationPath,
          inputs,
          responses,
          fallback,
        }),
      ],
    )

    this.insert({ projection: HandlerType, operation, variant: settings.variant, options })

    this.register({
      imports: {
        hono: ['Hono'],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
    })
  }

  override toString(): string {
    return `new Hono<AppEnv>().${this.method}(${
      toStringLiteral(toPathParams(this.path))
    }, ${this.handlers})`
  }
}
