import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { camelCase, decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import {
  TsSnippet,
  toParameterVariable,
  toPathParams,
  toStringLiteral
} from '@skmtc/lang-typescript'
import { BodyArgument } from './BodyArgument.ts'
import { DestructuredParams } from './DestructuredParams.ts'
import { ParamEntry } from './ParamEntry.ts'
import { ParamsArgument } from './ParamsArgument.ts'
import { RequestBody } from './RequestBody.ts'
import { Response } from './Response.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { toFirstSegment } from './toFirstSegment.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ExpressRouteArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
}

export class ExpressRoute extends TsSnippet {
  operation: OasOperation
  pathParams: Maybe<DestructuredParams>
  queryParams: Maybe<DestructuredParams>
  requestBody: Maybe<RequestBody>
  response: Response | ResponseVoid
  withAuth: boolean
  serviceName: string

  constructor({ context, operation, destinationPath }: ExpressRouteArgs) {
    super({ context })

    this.operation = operation

    const pathName = camelCase(operation.path, { upperFirst: true })
    this.serviceName = decapitalize(`${operation.method}${pathName}Service`)

    // Extract parameters
    const pathParams = operation.toParams(['path']).map(({ name }) => new ParamEntry({ context, name }))
    const queryParams = operation.toParams(['query']).map(({ name }) => new ParamEntry({ context, name }))

    // The route names each path parameter by its variable, so `req.params` does too
    this.pathParams = Group.from(
      new List(pathParams.map(({ variable }) => variable)),
      '{',
      '}'
    ).map(params => new DestructuredParams({ context, params, source: 'params' }))

    this.queryParams = Group.from(new List(queryParams), '{', '}').map(
      params => new DestructuredParams({ context, params, source: 'query' })
    )

    // Handle request body
    this.requestBody = operation
      .toRequestBodySchema()
      .map(schema => new RequestBody({ context, destinationPath, schema }))

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    this.withAuth = operation
      .toEffectiveSecurity()
      .flatMap(sec => sec.toSecurityScheme())
      .some(sc => sc.type === 'http' && sc.scheme.toLowerCase() === 'bearer')

    // Build service arguments
    const serviceArgs = new List<BodyArgument | ParamsArgument>([
      this.requestBody.map(() => new BodyArgument({ context })),
      Group.from(new List(pathParams.concat(queryParams)), '{', '}').map(
        params => new ParamsArgument({ context, params })
      )
    ])

    // Handle response
    this.response = operation
      .toSuccessSchema()
      .map(() => new Response({ context, serviceName: this.serviceName, serviceArgs }))
      .valueOrElse(() => new ResponseVoid({ context, serviceName: this.serviceName, serviceArgs }))

    // Register imports for services
    const firstSegment = toFirstSegment(operation)

    this.register({
      imports: {
        [`@/${firstSegment}/services.ts`]: [this.serviceName]
      },
      destinationPath
    })

    // Register auth middleware if needed
    if (this.withAuth) {
      this.register({
        imports: {
          '@/_shared/middleware.ts': ['authMiddleware']
        },
        destinationPath
      })
    }
  }

  override toString(): string {
    const { method, path } = this.operation

    // Express ends a route parameter's name at a character such as `-`
    const routePath = path.replaceAll(/(?<={)[^}]+(?=})/g, name => toParameterVariable(name))

    return `app.${method}(${toStringLiteral(toPathParams(routePath))}, ${
      this.withAuth ? 'authMiddleware,' : ''
    } async (req: Request, res: Response, next: NextFunction) => {
  try {
    ${this.pathParams}
    ${this.queryParams}

    ${this.requestBody}

    ${this.response}
  } catch (error) {
    next(error)
  }
})`
  }
}
