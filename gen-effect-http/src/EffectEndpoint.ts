import { capitalize } from '@skmtc/core/strings'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { EffectProjection } from '@skmtc/gen-effect-schema'
import { List } from '@skmtc/core/List'
import { nothing } from '@skmtc/core/Nothing'
import { toTsIdentifier } from '@skmtc/lang-typescript'
import { EffectHttpBase } from './base.ts'
import { EffectHttpBarrel } from './EffectHttpBarrel.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { EffectRequest } from './EffectRequest.ts'
import { ResponseRead } from './ResponseRead.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { TypedParameter } from './TypedParameter.ts'

/**
 * One operation as an Effect: a function of the operation's params (path,
 * query and header parameters as one object) and its JSON body, returning
 * `Effect<Response, HttpClientError | SchemaError, HttpClient>`. The request
 * is built with `HttpClientRequest`, sent through whatever `HttpClient` the
 * caller provides — base URL, auth, retries and status filtering are that
 * layer's — and the answer decoded with the response schema. The three
 * schemas are peer definitions from gen-effect-schema, referenced by NAME.
 *
 * An argument the operation has no use for is not in the signature: no
 * parameters, no `params`; no JSON body, no `body`. A response the document
 * gives no body for is not read.
 */
export class EffectEndpoint extends EffectHttpBase {
  parameters: List<TypedParameter>
  request: EffectRequest
  response: ResponseRead | ResponseVoid

  constructor(
    { context, operation, settings }: OasOperationProjectionConstructorArgs<
      EnrichmentSchema
    >,
  ) {
    super({ context, operation, settings })

    const name = capitalize(settings.identifier.name)
    const destinationPath = settings.exportPath

    const hasParams = operation.toParams(['path', 'query', 'header']).length > 0

    const parametersObject = operation.toParametersObject()

    const params = this.insert({
      projection: EffectProjection,
      schema: parametersObject,
      name: `${name}Params`,
    }).toIdentifier()

    const body = operation
      .toRequestBodySchema()
      .map((ref) => this.insert({ projection: EffectProjection, ref }).toIdentifier())

    const response = operation
      .toSuccessSchema()
      .map((ref) => this.insert({ projection: EffectProjection, ref }).toIdentifier())

    // The barrel line for this endpoint and for the parameters object, which
    // is in this file: it has no component, so the barrel of the model
    // generator does not have it. A body and a response are components,
    // with a name and a file of their own, and are in that barrel already.
    this.registerInto(
      context.toOperationContentSettings({
        projection: EffectHttpBarrel,
        operation,
        variant: settings.variant,
      }).exportPath,
      {
        reExports: {
          [destinationPath]: [settings.identifier, params].map(
            toTsIdentifier,
          ),
        },
      },
    )

    this.register({
      imports: {
        effect: ['Effect'],
        'effect/http': ['HttpClient'],
      },
    })

    this.parameters = new List([
      hasParams
        ? new TypedParameter({
          context,
          name: 'params',
          schemaName: params.name,
        })
        : nothing,
      body.map(({ name: schemaName }) =>
        new TypedParameter({ context, name: 'body', schemaName })
      ),
    ])

    this.request = new EffectRequest({
      context,
      operation,
      destinationPath,
      hasParams,
      bodyName: body.map((identifier) => identifier.name),
    })

    this.response = response
      .map(({ name: schemaName }) => new ResponseRead({ context, destinationPath, schemaName }))
      .valueOrElse(() => new ResponseVoid({ context }))
  }

  override toString(): string {
    return `(${this.parameters}) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    ${this.request}
    ${this.response}
  })`
  }
}
