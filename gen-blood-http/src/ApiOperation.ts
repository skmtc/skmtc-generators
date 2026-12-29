import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { BloodAttribute, BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BloodList } from '@skmtc/lang-blood/BloodList'
import { ApiOperationBase, toRouteName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationBody } from './OperationBody.ts'
import { OperationDescription } from './OperationDescription.ts'
import { OperationParameters } from './OperationParameters.ts'
import { OperationResult } from './OperationResult.ts'
import { OperationRoute } from './OperationRoute.ts'
import { ParameterBinding } from './ParameterBinding.ts'
import { ParameterType } from './ParameterType.ts'

/**
 * One operation, as a function of the service of its tag:
 *
 * ```blood
 * /// List the cakes.
 * ///
 * /// Sends a `GET` request to `/cakes`.
 * @http.get(path: "/cakes")
 * @http.query_params(per_page: "perPage")
 * @http.headers(x_request_id: "X-Request-Id")
 * fn get_cakes(per_page: Option<i64>, x_request_id: Option<str>) -> CakePage
 * ```
 *
 * The arguments are in one order for every function: the parameters of the
 * path, of the query, of the headers and of the cookies, and then the body.
 */
export class ApiOperation extends ApiOperationBase {
  // What stands above the declaration: Blood's definition reads the two here.
  description: string
  attributes: BloodAttribute[]
  parameters: BloodList
  result: OperationResult

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const { path, query, header, cookie, all } = new OperationParameters(operation)
    const { body, contentType } = new OperationBody({ context, destinationPath, operation })

    this.result = new OperationResult({ context, destinationPath, operation })

    this.description = `${new OperationDescription({ operation, parameters: all, contentType })}`

    this.attributes = [
      new BloodAttribute({
        name: toRouteName(operation),
        arguments: [new OperationRoute({ operation, path }), this.result.status.argument],
      }),
      new BloodAttribute({
        name: 'http.query_params',
        arguments: query.map((parameter) => new ParameterBinding(parameter)),
      }),
      new BloodAttribute({
        name: 'http.headers',
        arguments: [
          ...header.map((parameter) => new ParameterBinding(parameter)),
          contentType?.binding,
        ],
      }),
      new BloodAttribute({
        name: 'http.cookies',
        arguments: cookie.map((parameter) => new ParameterBinding(parameter)),
      }),
      ...(body === undefined ? [] : [body.attribute]),
    ]

    this.parameters = BloodList.toArguments([
      ...all.map(({ name, parameter, required }) =>
        new BloodNamedArgument({
          name,
          value: new ParameterType({ context, destinationPath, parameter, required }),
        })
      ),
      contentType?.parameter,
      body?.parameter,
    ])
  }

  override toString(): string {
    return `(${this.parameters}) -> ${this.result}`
  }
}
