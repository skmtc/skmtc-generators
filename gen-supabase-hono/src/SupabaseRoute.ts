import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { camelCase, decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { TsSnippet, toPathParams, toStringLiteral } from '@skmtc/lang-typescript'
import { BodyArgument } from './BodyArgument.ts'
import { ContextArgument } from './ContextArgument.ts'
import { DestructuredParams } from './DestructuredParams.ts'
import { ParamEntry } from './ParamEntry.ts'
import { ParamsArgument } from './ParamsArgument.ts'
import { RequestBody } from './RequestBody.ts'
import { Response } from './Response.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { toFirstSegment } from './toFirstSegment.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SupabaseRouteArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
}

export class SupabaseRoute extends TsSnippet {
  operation: OasOperation
  pathParams: Maybe<DestructuredParams>
  queryParams: Maybe<DestructuredParams>
  requestBody: Maybe<RequestBody>
  response: Response | ResponseVoid
  withBearerAuth: boolean

  constructor({ context, operation, destinationPath }: SupabaseRouteArgs) {
    super({ context })

    this.operation = operation

    const pathName = camelCase(operation.path, { upperFirst: true })

    const serviceName = decapitalize(`${operation.method}${pathName}Api`)

    const pathParams = operation.toParams(['path']).map(({ name }) => new ParamEntry({ context, name }))
    const queryParams = operation.toParams(['query']).map(({ name }) => new ParamEntry({ context, name }))

    this.pathParams = Group.from(new List(pathParams), '{', '}').map(
      params => new DestructuredParams({ context, params, source: 'param' })
    )

    this.queryParams = Group.from(new List(queryParams), '{', '}').map(
      params => new DestructuredParams({ context, params, source: 'query' })
    )

    this.requestBody = operation
      .toRequestBodySchema()
      .map(schema => new RequestBody({ context, destinationPath, schema }))

    // An operation with no `security` of its own has the document's.
    // `security: []` on the operation removes it.
    this.withBearerAuth = operation
      .toEffectiveSecurity()
      .flatMap(sec => sec.toSecurityScheme())
      .some(sc => sc.type === 'http' && sc.scheme.toLowerCase() === 'bearer')

    const serviceArgs = new List<ContextArgument | BodyArgument | ParamsArgument>([
      new ContextArgument({ context, name: 'supabase' }),
      this.withBearerAuth ? new ContextArgument({ context, name: 'claims' }) : nothing,
      this.requestBody.map(() => new BodyArgument({ context })),
      Group.from(new List(pathParams.concat(queryParams)), '{', '}').map(
        params => new ParamsArgument({ context, params })
      )
    ])

    this.response = operation
      .toSuccessSchema()
      .map(() => new Response({ context, serviceName, serviceArgs, destinationPath }))
      .valueOrElse(() => new ResponseVoid({ context, serviceName, serviceArgs }))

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

  ${this.pathParams}
  ${this.queryParams}

  ${this.requestBody}

  ${this.response}
})`
  }
}
