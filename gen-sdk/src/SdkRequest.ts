import { CustomValue } from '@skmtc/core/CustomValue'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { toTsValue, TsProjection } from '@skmtc/gen-cli-typescript'
import { ArgsBody } from './ArgsBody.ts'
import { ARGS, BODY_ARG, LIB_REQUEST, SdkRequestBase, toArgsName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { RequestBody } from './RequestBody.ts'
import { RequestPath } from './RequestPath.ts'
import { RequestSecurity } from './RequestSecurity.ts'
import { RequestValue } from './RequestValue.ts'
import { OperationArgs } from './SdkArgs.ts'

/**
 * The function that returns one operation's request, not sent: the method,
 * the path with its values, the query and header parameters, the security
 * requirements and the body. It adds no base URL and no credentials,
 * and it sends nothing, so a caller can print the request, or send it its
 * own way.
 *
 * A part the operation does not have is not written: no parameter and no
 * body, no `args`; no query parameter, no `query`.
 */
export class SdkRequest extends SdkRequestBase {
  /**
   * The gen-typescript type of `args`, the function's one argument:
   * `CreateApiAccountsAccountIdD1DatabaseRequestArgs`. It is written into
   * the function's file.
   */
  argsType: Maybe<string>
  method: string
  path: RequestPath
  /** `[exploded('name', args.query.name), exploded('page', args.query.page)]`, in the document's order. */
  query: Maybe<List<RequestValue>>
  /** `[header('If-Match', args.headers['If-Match'])]`. */
  headers: Maybe<List<RequestValue>>
  security: RequestSecurity
  body: Maybe<RequestBody>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const destinationPath = settings.exportPath
    const { path, query, headers, body, groups, isEmpty } = new OperationArgs({ operation })
    const toValues = (parameters: typeof query): Maybe<List<RequestValue>> =>
      parameters.length === 0 ? nothing : new Present(
        new List(parameters.map((parameter) => new RequestValue({ context, destinationPath, parameter }))),
      )
    // A schema that a generator builds holds no object inside an object. So
    // each kind of parameter, and the body, is in `args` as the type that the
    // gen-typescript clone writes for it, in place.
    const parameters = groups.reduce<OasObject>(
      (schema, group) =>
        schema.addProperty({
          name: group.name,
          schema: new CustomValue({
            context,
            value: toTsValue({ schema: group.schema, destinationPath, required: true, context }),
          }),
          required: true,
        }),
      OasObject.empty(),
    )
    const schema = body.schema === undefined ? parameters : parameters.addProperty({
      name: BODY_ARG,
      schema: new CustomValue({
        context,
        value: new ArgsBody({ context, destinationPath, schema: body.schema, bytes: body.raw !== undefined }),
      }),
      required: body.required,
    })

    this.argsType = isEmpty ? nothing : new Present(
      this.insert({ projection: TsProjection, schema, name: toArgsName(settings.identifier.name) }).toName(),
    )
    this.method = operation.method.toUpperCase()
    this.path = new RequestPath({ context, destinationPath, path: operation.path, parameters: path })
    this.query = toValues(query)
    this.headers = toValues(headers)
    this.security = new RequestSecurity({ context, destinationPath, operation })
    this.body = body.media === undefined
      ? nothing
      : new Present(new RequestBody({ context, destinationPath, media: body.media, raw: body.raw }))

    this.register({ imports: { [LIB_REQUEST]: [{ name: 'ApiRequest', type: 'type' }] } })
  }

  override toString(): string {
    return `(${this.argsType.map((type) => `${ARGS}: ${type}`)}): ApiRequest => ({
  method: '${this.method}',
  path: ${this.path},
  ${this.query.map((values) => `query: [${values}],`)}
  ${this.headers.map((values) => `headers: [${values}],`)}
  ${this.security}
  ${this.body}
})`
  }
}
