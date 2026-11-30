import type { GenerateContextType, OasOperation, OasParameterLocation } from '@skmtc/core'
import { toInputSchemaName } from './base.ts'
import { StreamInput } from './StreamInput.ts'
import { ValidatedInput, type ValidationTarget } from './ValidatedInput.ts'

type RouteInputsArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

type ParameterTarget = {
  location: OasParameterLocation
  target: ValidationTarget
  /** The key of the handler's input that holds the parameters. */
  key: string
}

const parameterTargets: ParameterTarget[] = [
  { location: 'path', target: 'param', key: 'params' },
  { location: 'query', target: 'query', key: 'query' },
  { location: 'header', target: 'header', key: 'headers' },
  { location: 'cookie', target: 'cookie', key: 'cookies' },
]

type BodyTarget = {
  target: ValidationTarget
  /** `undefined` reads the JSON media type of the body. */
  mediaType: string | undefined
}

// In order of preference: a body that offers JSON is read as JSON.
const bodyTargets: BodyTarget[] = [
  { target: 'json', mediaType: undefined },
  { target: 'form', mediaType: 'multipart/form-data' },
  { target: 'form', mediaType: 'application/x-www-form-urlencoded' },
]

/**
 * What a route reads from the request: the parameters of each location that
 * has any, and the body.
 *
 * A JSON or form body is validated. A body under any other media type has no
 * parser, so the handler gets its stream, unread.
 *
 * Each input is in three places of the output, so this class reads the
 * operation once and holds the three lists.
 */
export class RouteInputs {
  validators: ValidatedInput['validator'][]
  properties: (ValidatedInput | StreamInput)['property'][]
  arguments: (ValidatedInput | StreamInput)['argument'][]

  constructor({ context, operation, destinationPath }: RouteInputsArgs) {
    const parameters = parameterTargets
      .filter(({ location }) => operation.toParams([location]).length > 0)
      .map(({ location, target, key }) =>
        new ValidatedInput({
          context,
          destinationPath,
          target,
          key,
          schema: operation.toParametersObject([location]),
          fallbackName: toInputSchemaName(operation, key),
        })
      )

    const [body] = bodyTargets.flatMap(({ target, mediaType }) => {
      const schema = operation.toRequestBody(({ schema }) => schema, mediaType)

      return schema === undefined ? [] : [{ target, schema }]
    })

    const validated = body === undefined ? parameters : [
      ...parameters,
      new ValidatedInput({
        context,
        destinationPath,
        target: body.target,
        key: 'body',
        schema: body.schema,
        fallbackName: toInputSchemaName(operation, 'body'),
      }),
    ]

    const streamed = body === undefined && operation.requestBody !== undefined
      ? [new StreamInput({ context })]
      : []

    this.validators = validated.map(({ validator }) => validator)
    this.properties = [...validated, ...streamed].map(({ property }) => property)
    this.arguments = [...validated, ...streamed].map(({ argument }) => argument)
  }
}
