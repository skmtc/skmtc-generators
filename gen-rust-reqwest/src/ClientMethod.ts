import { List } from '@skmtc/core/List'
import { type Maybe, Present } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import { RsReceiver } from '@skmtc/lang-rust/RsFunction'
import { BODY_PARAMETER, ClientMethodBase } from './base.ts'
import { ClientRequest } from './ClientRequest.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodDescription } from './MethodDescription.ts'
import { MethodParameter } from './MethodParameter.ts'
import { MethodResult } from './MethodResult.ts'
import { OperationParameters } from './OperationParameters.ts'

/**
 * One operation, as an async method of the client.
 *
 * ```rust
 * /// Update a pet.
 * ///
 * /// Sends a `PUT` request to `/pets/{petId}`.
 * pub async fn update_pets_pet_id(&self, pet_id: String, dry_run: Option<bool>, body: NewPet) -> client::Result<Pet> {
 *     self.request(reqwest::Method::PUT, "/pets/{petId}")
 *         .path("petId", pet_id)
 *         .query("dryRun", dry_run)
 *         .body("application/json", body)
 *         .fetch()
 *         .await
 * }
 * ```
 *
 * The arguments are in one order for every method: the parameters of the
 * path, of the query and of the headers, and then the body. The method
 * takes each value and gives it to the request.
 *
 * `toRsSerdeType` of `@skmtc/gen-rust-serde` renders the type of each
 * parameter, of the body and of the response where it is used. A
 * component is then its name with an import. The parser makes an inline
 * object, enum or union a component too.
 */
export class ClientMethod extends ClientMethodBase {
  // The comment above the declaration: Rust's definition reads it here.
  description: Maybe<MethodDescription>
  /** `&self`, then one parameter for each value of the request. */
  parameters: List<RsReceiver | MethodParameter>
  result: MethodResult
  request: ClientRequest
  /** The braces of the method, around the request. */
  body: RsBlock

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation).all

    this.description = new Present(new MethodDescription({ operation, parameters }))

    this.parameters = new List([
      new RsReceiver(),
      ...parameters.map(({ parameter, name, required }) =>
        new MethodParameter({
          context,
          destinationPath,
          name,
          schema: parameter.toSchema(),
          required,
        })
      ),
      operation.toRequestBody(({ schema, requestBody }) =>
        new MethodParameter({
          context,
          destinationPath,
          name: BODY_PARAMETER,
          schema: schema.origin === 'root' ? schema.resolve() : schema,
          required: requestBody.required,
        })
      ),
    ])

    this.result = new MethodResult({ context, destinationPath, operation })

    this.request = new ClientRequest({ operation, parameters })

    this.body = new RsBlock([this.request])
  }

  override toString(): string {
    return `(${this.parameters}) -> ${this.result} ${this.body}`
  }
}
