import type { OasExample } from '@skmtc/core/OasExample'
import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { collateExamples } from '@skmtc/core/collateExamples'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toStringLiteral } from '@skmtc/lang-typescript'
import { MswBase } from './base.ts'
import { ContentTypeInit } from './ContentTypeInit.ts'
import { isEmpty } from '@skmtc/core/isEmpty'
import { toTsValue, TsNever } from '@skmtc/gen-typescript'
import type { EnrichmentSchema } from './enrichments.ts'

/**
 * The data a JSON example holds: `dataValue`, then `value`, then the parsed
 * `serializedValue`. An explicit `null` is data, and not "no example".
 */
const toExampleData = ({ dataValue, value, serializedValue }: OasExample): Maybe<unknown> =>
  dataValue.or(value).or(serializedValue.map(toParsed))

/** The value that a JSON text holds, or `nothing` when the text is not JSON. */
const toParsed = (text: string): Maybe<unknown> => {
  try {
    return new Present<unknown>(JSON.parse(text))
  } catch {
    return nothing
  }
}

export class MockRoute extends MswBase {
  /** The data of the response: an example of the document, or one made from the schema. */
  responseData: Maybe<unknown>
  requestBodyType: TypeSystemValue
  responseType: TypeSystemValue
  pathParamsType: TypeSystemValue
  /** The `Content-Type` to send, when it is not the `application/json` that `HttpResponse.json` sets. */
  contentType: Maybe<ContentTypeInit>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const response = operation.toSuccessResponse().map(success => success.resolve())
    const json = response.map(success => success.toJsonContent())
    const schema = operation.toSuccessSchema()

    this.contentType = json.map(({ contentType }) =>
      contentType === 'application/json' ? nothing : new ContentTypeInit({ context, contentType })
    )

    const example = response
      .map(({ content }) => json.map(({ mediaType }) => Maybe.fromUndefined(content[mediaType])))
      .map(({ examples }) => Maybe.fromUndefined(Object.values(examples)[0]))
      .map(first => toExampleData(first.resolve()))

    this.responseData = example.or(schema.map(objectSchema => collateExamples({ objectSchema, depth: 0 })))

    this.requestBodyType = operation
      .toRequestBodySchema()
      .map(ref =>
        toTsValue({
          context,
          schema: ref,
          destinationPath: settings.exportPath,
          required: true
        })
      )
      .valueOrElse(() => new TsNever({ context, generatorKey: this.generatorKey }))

    const pathParams = operation.toParametersObject(['path'])

    const isPathParamsEmpty = isEmpty(pathParams.properties)

    this.pathParamsType = isPathParamsEmpty
      ? new TsNever({ context, generatorKey: this.generatorKey })
      : toTsValue({
          context,
          schema: pathParams,
          destinationPath: settings.exportPath,
          required: true
        })

    this.responseType = schema
      .map(ref =>
        toTsValue({
          context,
          schema: ref,
          destinationPath: settings.exportPath,
          required: true
        })
      )
      .valueOrElse(() => new TsNever({ context, generatorKey: this.generatorKey }))

    this.register({
      imports: {
        msw: ['http', 'HttpResponse']
      }
    })
  }

  override toString(): string {
    const { method, path } = this.operation

    const route = `${path.replaceAll(/{([^}]*)}/g, ':$1')}`

    return `http.${method}<${this.pathParamsType}, ${this.requestBodyType}, ${
      this.responseType
    }>(${toStringLiteral(route)}, () => {
  return HttpResponse.json(${JSON.stringify(this.responseData, null, 2)}${this.contentType})
})`
  }
}
