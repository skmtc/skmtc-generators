import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { scalaCirceProjections } from '@skmtc/gen-scala-circe/entry'
import { createTrait } from '@skmtc/lang-scala/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-scala/register'
import { toGeneratedPath } from '@skmtc/lang-scala/toGeneratedPath'
import denoJson from '../deno.json' with { type: 'json' }
import { SERVICES_NAME, SERVICES_PATH } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { Services } from './Services.ts'

// gen-scala-circe's are here because the type of a parameter, of a body
// and of a response is rendered with `toScalaCirceValue`.
export const scalaSttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...scalaCirceProjections,
]

export const scalaSttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: scalaSttpProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service: `Services` is one definition for the run, found or
  // made on the first operation.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    const destinationPath = toGeneratedPath(context, SERVICES_PATH)
    const existing = context.findDefinition({ name: SERVICES_NAME, exportPath: destinationPath })

    const services = existing?.value instanceof Services ? existing.value : defineAndRegister(context, {
      identifier: createTrait(SERVICES_NAME),
      value: new Services({ context }),
      destinationPath,
    }).value

    services.add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
