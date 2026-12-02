import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { PhpDtoProjection } from '@skmtc/gen-php-dto'
import { createClass, FINAL_READONLY } from '@skmtc/lang-php/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-php/register'
import { CLIENT_NAME, GENERATOR_ID, toClientPath } from './base.ts'
import { Client } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-php-dto's is here because the type of a parameter and of a response
// is rendered with its router, which inserts each model.
export const phpGuzzleProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  PhpDtoProjection,
]

/**
 * The client of this run: found, or made for the first operation. Many
 * operations add to it, so it is found by its name and its file.
 */
const toClient = (context: GenerateContextType): Client => {
  const destinationPath = toClientPath(context)

  const existing = context.findDefinition({
    name: CLIENT_NAME,
    exportPath: destinationPath,
  })

  return existing?.value instanceof Client
    ? existing.value
    : defineAndRegister(context, {
      identifier: createClass(CLIENT_NAME, { modifiers: FINAL_READONLY }),
      value: new Client({ context }),
      destinationPath,
    }).value
}

export const phpGuzzleEntry = toOasOperationEntry<EnrichmentSchema>({
  id: GENERATOR_ID,
  toEnrichmentSchema,
  projections: phpGuzzleProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toClient(context).add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
