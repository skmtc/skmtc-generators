import { camelCase, decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { TsSnippet, toPathParams, toStringLiteral, List, type ListObject } from '@skmtc/lang-typescript'
import { ParamEntry } from './ParamEntry.ts'
import { RequestBody } from './RequestBody.ts'
import { Response } from './Response.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { toFirstSegment } from './toFirstSegment.ts'

type SupabaseRouteArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

export class SupabaseRoute extends TsSnippet {
  operation: OasOperation
  pathParams: ListObject<ParamEntry>
  queryParams: ListObject<ParamEntry>
  requestBody: RequestBody
  response: Response | ResponseVoid
  withBearerAuth: boolean

  constructor({ context, operation, destinationPath }: SupabaseRouteArgs) {
    super({ context })

    this.operation = operation

    const pathName = camelCase(operation.path, { upperFirst: true })

    const serviceName = decapitalize(`${operation.method}${pathName}Api`)

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const pathParams = operation.toParams(['path']).map(({ name }) => new ParamEntry({ context, name }))
    const queryParams = operation.toParams(['query']).map(({ name }) => new ParamEntry({ context, name }))

    this.pathParams = List.toObject(pathParams)
    this.queryParams = List.toObject(queryParams)

    const combinedParams = List.toObject(pathParams.concat(queryParams))

    const requestBodySchema = operation.toRequestBody(({ schema }) => schema)

    this.requestBody = new RequestBody({
      context,
      serviceName,
      destinationPath,
      requestBodySchema
    })

    const args = [`supabase: c.get('supabase')`]

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    this.withBearerAuth = operation
      .toEffectiveSecurity()
      .flatMap(sec => sec.toSecurityScheme())
      .some(sc => sc.type === 'http' && sc.scheme.toLowerCase() === 'bearer')

    if (this.withBearerAuth) {
      args.push(`claims: c.get('claims')`)
    }

    if (requestBodySchema) {
      args.push(`body`)
    }

    if (combinedParams.values.length > 0) {
      args.push(`params: ${combinedParams}`)
    }

    const serviceArgs = List.toObject(args)

    const hasResponse = Boolean(responseSchema)

    this.response = hasResponse
      ? new Response({ context, serviceName, serviceArgs, destinationPath })
      : new ResponseVoid({ context, serviceName, serviceArgs })

    const firstSegment = toFirstSegment(operation)

    this.register({
      imports: {
        [`@/${firstSegment}/services.ts`]: [serviceName],
        '@/_shared/middleware.ts': ['withSupabase']
      },
      destinationPath
    })

    if (this.withBearerAuth) {
      this.register({
        imports: { '@/_shared/middleware.ts': ['withClaims'] },
        destinationPath
      })
    }
  }

  override toString(): string {
    const { method, path } = this.operation

    return `app.${method}(${toStringLiteral(toPathParams(path))}, withSupabase, ${
      this.withBearerAuth ? 'withClaims,' : ''
    } async c => {
  console.log(${toStringLiteral(`${method} ${toPathParams(path)}`)})

  ${this.pathParams.values.length > 0 ? `const ${this.pathParams} = c.req.param()` : ''}
  ${this.queryParams.values.length > 0 ? `const ${this.queryParams} = c.req.query()` : ''}

  ${this.requestBody}

  ${this.response}
})`
  }
}
