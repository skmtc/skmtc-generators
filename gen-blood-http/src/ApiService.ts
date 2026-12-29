import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { BloodBlock } from '@skmtc/lang-blood/BloodBlock'
import { ApiServiceBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

/**
 * The operations of one tag, as a Blood service:
 *
 * ```blood
 * @derive(http.Api)
 * pub service CakesApi {
 *     @http.get(path: "/cakes")
 *     fn get_cakes() -> Vec<Cake>
 *
 *     @http.post(path: "/cakes", status: 201)
 *     @http.body(body)
 *     fn create_cakes(body: Cake) -> Cake
 * }
 * ```
 *
 * The compiler writes the rest from `http.Api`: the client
 * (`CakesApi.Http.Client`), the URLs and the routes of a server.
 *
 * It is the Index of the generator: `ApiOperation` adds each operation to
 * `definitions` as the engine builds it.
 */
export class ApiService extends ApiServiceBase {
  // The attributes above the declaration: Blood's definition reads them here.
  attributes: BloodAttribute[] = [new BloodAttribute({ name: 'derive', arguments: ['http.Api'] })]
  operations: BloodBlock

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    // The block reads `definitions` when it renders: the operations arrive
    // after this constructor.
    this.operations = new BloodBlock(this.definitions, { separator: '\n\n' })
  }

  override toString(): string {
    return `${this.operations}`
  }
}
