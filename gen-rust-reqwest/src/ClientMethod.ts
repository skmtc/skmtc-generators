import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { OasVoid } from '@skmtc/core/OasVoid'
import { withVariant } from '@skmtc/core/withVariant'
import { toRsSerdeType } from '@skmtc/gen-rust-serde'
import { RsAwait, RsChain } from '@skmtc/lang-rust/RsChain'
import { RsFunctionValue, RsReceiver } from '@skmtc/lang-rust/RsFunction'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsName } from '@skmtc/lang-rust/RsName'
import { toRsOasOperationProjectionBase } from '@skmtc/lang-rust/toRsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY_PARAMETER, RESULT_TYPE } from './base.ts'
import { ClientMethods } from './ClientMethods.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodDescription } from './MethodDescription.ts'
import { MethodParameter } from './MethodParameter.ts'
import { OperationParameters } from './OperationParameters.ts'
import { BodyStep, FetchStep, ParameterStep, RequestStart, SendStep } from './RequestSteps.ts'

const ClientMethodBase = toRsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The name of the method, from the method and the path of the operation
  // (`GET /pets/{petId}` is `get_pets_pet_id`). `operationId` is the
  // document author's, and changes without notice.
  toIdentifierName: ({ operation, variant }) =>
    new RsName(withVariant(toEndpointName(operation), variant)).toSnake(),
  // The caller awaits each method.
  toIdentifierType: () => ({ type: 'asyncFn' }),
  toIndex: () => ClientMethods,
})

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
 * component is then its name with an import, and an inline object is a
 * struct in this file.
 */
export class ClientMethod extends ClientMethodBase {
  // The comment above the declaration: Rust's definition reads it here.
  description: MethodDescription
  value: RsFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation).all

    const response = operation.toSuccessResponse()?.resolve().toSchema()

    this.description = new MethodDescription({ operation, parameters })

    this.value = new RsFunctionValue({
      parameters: [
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
            schema,
            required: requestBody.required === true,
          })
        ),
      ],
      result: new RsGeneric({
        name: RESULT_TYPE,
        arguments: [
          toRsSerdeType({
            schema: response ?? OasVoid.empty(),
            required: true,
            destinationPath,
            context,
          }),
        ],
      }),
      statements: [
        new RsChain({
          receiver: new RequestStart(operation),
          links: [
            ...parameters.map((named) => new ParameterStep(named)),
            operation.toRequestBody(({ contentType }) => new BodyStep(contentType)),
            // A response with no JSON has no value to read.
            response === undefined ? new SendStep() : new FetchStep(),
            new RsAwait(),
          ],
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
