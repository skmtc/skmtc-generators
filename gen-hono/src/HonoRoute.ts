import invariant from 'tiny-invariant'
import type { Method } from '@skmtc/core/Method'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import {
  createType,
  createVariable,
  defineAndRegister,
  List,
  toPathParams,
  toStringLiteral,
} from '@skmtc/lang-typescript'
import { Authorize } from './Authorize.ts'
import {
  APP_NAME,
  APP_PATH,
  DEPS_PATH,
  HonoBase,
  toHandlerTypeName,
  toInputName,
  toResultName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { HandlerInput } from './HandlerInput.ts'
import { HandlerResult } from './HandlerResult.ts'
import { HandlerType } from './HandlerType.ts'
import { HonoApp } from './HonoApp.ts'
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
  handlers: List<(Authorize | Validator | RouteAction)[], ', '>

  constructor(
    { context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>,
  ) {
    super({ context, operation, settings })

    this.method = operation.method
    this.path = operation.path

    const destinationPath = settings.exportPath
    const inputs = new RouteInputs({ context, operation, destinationPath })
    const responses = new RouteResponses({ context, operation, destinationPath })
    const fallback = new RouteFallback({ context, operation, destinationPath })

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    const requirements = operation.security ?? context.document.value.security ?? []

    this.handlers = new List(
      [
        requirements.length > 0
          ? new Authorize({ context, destinationPath, requirements })
          : undefined,
        ...inputs.validated.map(({ target, schemaName }) =>
          new Validator({ context, destinationPath, target, schemaName })
        ),
        new RouteAction({ context, operation, destinationPath, inputs, responses, fallback }),
      ],
      { separator: ', ' },
    )

    defineAndRegister(context, {
      identifier: createType(toInputName(operation)),
      value: new HandlerInput({ context, destinationPath, inputs }),
      destinationPath,
    })

    defineAndRegister(context, {
      identifier: createType(toResultName(operation)),
      value: new HandlerResult({ context, destinationPath, responses, fallback }),
      destinationPath,
    })

    defineAndRegister(context, {
      identifier: createType(toHandlerTypeName(operation)),
      value: new HandlerType({ context, operation }),
      destinationPath,
    })

    this.register({
      imports: {
        hono: ['Hono'],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
    })

    const app = context.findDefinition({ name: APP_NAME, exportPath: APP_PATH }) ??
      defineAndRegister(context, {
        identifier: createVariable(APP_NAME),
        value: new HonoApp({ context }),
        destinationPath: APP_PATH,
      })

    invariant(app.value instanceof HonoApp, 'app must be an instance of HonoApp')

    app.value.mount({
      routeName: settings.identifier.name,
      routePath: destinationPath,
      path: operation.path,
    })
  }

  override toString(): string {
    return `new Hono<AppEnv>().${this.method}(${
      toStringLiteral(toPathParams(this.path))
    }, ${this.handlers})`
  }
}
