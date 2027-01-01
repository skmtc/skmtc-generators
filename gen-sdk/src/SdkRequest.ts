import { CustomValue } from '@skmtc/core/CustomValue'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toTsValue, TsProjection } from '@skmtc/gen-typescript'
import { TsSnippet } from '@skmtc/lang-typescript'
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
   * `args`, the function's one argument, with its gen-typescript type:
   * `args: CreateApiAccountsAccountIdD1DatabaseRequestArgs`. The type is
   * written into the function's file. `nothing` when the operation takes
   * nothing.
   */
  args: Maybe<ArgsParameter>
  method: string
  path: RequestPath
  /**
   * The properties of the request after its path, each left out when the
   * operation does not have it: the query parameters, the header parameters,
   * the security requirements and the body.
   */
  properties: List<RequestValues | RequestSecurity | RequestBody>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const destinationPath = settings.exportPath
    const { path, query, headers, body, groups, isEmpty } = new OperationArgs({ operation })
    // A schema that a generator builds holds no object inside an object. So
    // each kind of parameter, and the body, is in `args` as the type that the
    // gen-typescript writes for it, in place.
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
    const schema = body.schema
      .map((bodySchema) =>
        parameters.addProperty({
          name: BODY_ARG,
          schema: new CustomValue({
            context,
            value: new ArgsBody({ context, destinationPath, schema: bodySchema, bytes: !body.raw.isNothing() }),
          }),
          required: body.required,
        })
      )
      .valueOr(parameters)

    this.args = isEmpty ? nothing : new ArgsParameter({
      context,
      type: this.insert({ projection: TsProjection, schema, name: toArgsName(settings.identifier.name) }).toName(),
    })
    this.method = operation.method.toUpperCase()
    this.path = new RequestPath({ context, destinationPath, path: operation.path, parameters: path })
    this.properties = new List<RequestValues | RequestSecurity | RequestBody>(
      [
        query.length === 0 ? nothing : new RequestValues({ context, destinationPath, key: 'query', parameters: query }),
        headers.length === 0
          ? nothing
          : new RequestValues({ context, destinationPath, key: 'headers', parameters: headers }),
        new RequestSecurity({ context, destinationPath, operation }),
        body.media.map((media) => new RequestBody({ context, destinationPath, media, raw: body.raw })),
      ],
      ',\n  ',
    )

    this.register({ imports: { [LIB_REQUEST]: [{ name: 'ApiRequest', type: 'type' }] } })
  }

  override toString(): string {
    return `(${this.args}): ApiRequest => ({
  method: '${this.method}',
  path: ${this.path},
  ${this.properties}
})`
  }
}

/** Arguments for {@link ArgsParameter}. */
type ArgsParameterArgs = {
  context: GenerateContextType
  /** The name of the type of `args`. */
  type: string
}

/** `args: CreateApiAccountsAccountIdD1DatabaseRequestArgs`: the one argument that a function reads its values from. */
export class ArgsParameter extends TsSnippet {
  type: string

  constructor({ context, type }: ArgsParameterArgs) {
    super({ context })

    this.type = type
  }

  override toString(): string {
    return `${ARGS}: ${this.type}`
  }
}

/** Arguments for {@link RequestValues}. */
type RequestValuesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The property of the request that holds the values. */
  key: 'query' | 'headers'
  parameters: OasParameter[]
}

/**
 * `query: [exploded('name', args.query.name), exploded('page', args.query.page)]`:
 * the parameters of one kind, each with its value, in the document's order.
 */
class RequestValues extends TsSnippet {
  key: 'query' | 'headers'
  values: List<RequestValue>

  constructor({ context, destinationPath, key, parameters }: RequestValuesArgs) {
    super({ context })

    this.key = key
    this.values = new List(parameters.map((parameter) => new RequestValue({ context, destinationPath, parameter })))
  }

  override toString(): string {
    return `${this.key}: [${this.values}]`
  }
}
