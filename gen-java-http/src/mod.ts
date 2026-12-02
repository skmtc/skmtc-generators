import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { jacksonProjections } from '@skmtc/gen-java-jackson'
import { createType } from '@skmtc/lang-java/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-java/register'
import denoJson from '../deno.json' with { type: 'json' }
import { Api } from './Api.ts'
import { API_NAME, API_PATH } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-java-jackson's are here because the type of a parameter, of a body
// and of a response is rendered with its `toJacksonValue`.
export const javaHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...jacksonProjections,
]

export const javaHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: javaHttpProjections,
  // Each operation gives a method of the service of its tag. `Api` is an
  // accumulator: it is found, or made for the first operation, and gets
  // the service of each operation.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    const api =
      context.findDefinition({ name: API_NAME, exportPath: API_PATH }) ??
        defineAndRegister(context, {
          identifier: createType(API_NAME),
          value: new Api(),
          destinationPath: API_PATH,
        })

    if (api.value instanceof Api) {
      api.value.add(operation)
    }
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
