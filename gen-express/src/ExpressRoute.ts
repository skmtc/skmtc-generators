import { camelCase, decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import {
  TsSnippet,
  toParameterVariable,
  toPathParams,
  toStringLiteral,
  List,
  type ListObject
} from '@skmtc/lang-typescript'
import { ParamEntry } from './ParamEntry.ts'
import { RequestBody } from './RequestBody.ts'
import { Response } from './Response.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { toFirstSegment } from './toFirstSegment.ts'

type ExpressRouteArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

export class ExpressRoute extends TsSnippet {
  operation: OasOperation
  pathParams: ListObject<string>
  queryParams: ListObject<ParamEntry>
  requestBody: RequestBody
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
    this.pathParams = List.toObject(pathParams.map(({ variable }) => variable))
    this.queryParams = List.toObject(queryParams)

    const combinedParams = List.toObject(pathParams.concat(queryParams))

    // Handle request body
    const requestBodySchema = operation.toRequestBody(({ schema }) => schema)

    this.requestBody = new RequestBody({
      context,
      serviceName: this.serviceName,
      destinationPath,
      requestBodySchema
    })

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    this.withAuth = operation
      .toEffectiveSecurity()
      .flatMap(sec => sec.toSecurityScheme())
      .some(sc => sc.type === 'http' && sc.scheme.toLowerCase() === 'bearer')

    // Build service arguments
    const args = []

    if (requestBodySchema) {
      args.push(`body`)
    }

    if (combinedParams.values.length > 0) {
      args.push(`params: ${combinedParams}`)
    }

    const serviceArgs = List.toObject(args)

    // Handle response
    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()
    const hasResponse = Boolean(responseSchema)

    this.response = hasResponse
      ? new Response({ context, serviceName: this.serviceName, serviceArgs })
      : new ResponseVoid({ context, serviceName: this.serviceName, serviceArgs })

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
    ${this.pathParams.values.length > 0 ? `const ${this.pathParams} = req.params` : ''}
    ${this.queryParams.values.length > 0 ? `const ${this.queryParams} = req.query` : ''}

    ${this.requestBody}

    ${this.response}
  } catch (error) {
    next(error)
  }
})`
  }
}
