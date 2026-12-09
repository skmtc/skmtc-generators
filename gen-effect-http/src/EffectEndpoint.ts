import { capitalize } from '@skmtc/core/strings'
import { OasVoid } from '@skmtc/core/OasVoid'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { EffectProjection } from '@skmtc/gen-effect-schema'
import { List, type ListParams, toTsIdentifier } from '@skmtc/lang-typescript'
import { BARREL_PATH, EffectHttpBase } from './base.ts'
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
  parameters: ListParams<TypedParameter>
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

    const params = this.insertNormalizedModel(EffectProjection, {
      schema: parametersObject,
      fallbackName: `${name}Params`,
    }).identifier

    const bodySchema = operation.toRequestBody(({ schema }) => schema)

    const body = bodySchema === undefined ? null : this.insertNormalizedModel(
      EffectProjection,
      { schema: bodySchema, fallbackName: `${name}Body` },
    ).identifier

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined ||
        responseSchema instanceof OasVoid
      ? null
      : this.insertNormalizedModel(EffectProjection, {
        schema: responseSchema,
        fallbackName: `${name}Response`,
      }).identifier

    // The barrel line for this endpoint and for the schemas that co-locate
    // with it. `insertNormalizedModel` names a schema with no `$ref` by the
    // fallback and writes it into this file without running the peer's
    // constructor, so the peer's own barrel registration never sees it.
    // That is the parameters object, and a body or response that is a scalar
    // or an array. A `$ref` keeps its own name and path and is in the
    // peer's barrel already. The parser makes an object body or response a
    // component with a name from the operation, such as `${name}Response`,
    // so the name alone does not tell the two apart.
    const coLocated = [
      { identifier: params, schema: parametersObject },
      { identifier: body, schema: bodySchema },
      { identifier: response, schema: responseSchema },
    ].flatMap(({ identifier, schema }) =>
      identifier !== null && schema?.isRef() === false ? [identifier] : []
    )

    this.registerInto(
      BARREL_PATH,
      {
        reExports: {
          [destinationPath]: [settings.identifier, ...coLocated].map(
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

    this.parameters = List.toParams([
      hasParams
        ? new TypedParameter({
          context,
          name: 'params',
          schemaName: params.name,
        })
        : undefined,
      body === null
        ? undefined
        : new TypedParameter({ context, name: 'body', schemaName: body.name }),
    ])

    this.request = new EffectRequest({
      context,
      operation,
      destinationPath,
      hasParams,
      bodyName: body === null ? null : body.name,
    })

    this.response = response === null
      ? new ResponseVoid({ context })
      : new ResponseRead({
        context,
        destinationPath,
        schemaName: response.name,
      })
  }

  override toString(): string {
    return `${this.parameters} =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    ${this.request}
    ${this.response}
  })`
  }
}
