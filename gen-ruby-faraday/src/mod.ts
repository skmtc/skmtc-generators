// `Service.ts` loads first. Its class is made from a base of `base.ts`,
// and `base.ts` names that class as the Index of a method. So `base.ts`
// must be complete before the class is made, which is the order that
// this import gives.
import './Service.ts'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { rubyDataProjections } from '@skmtc/gen-ruby-data'
import { createModule } from '@skmtc/lang-ruby/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-ruby/register'
import denoJson from '../deno.json' with { type: 'json' }
import { SERVICES_NAME, ServicesFile } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { Services } from './Services.ts'

// gen-ruby-data's are here because the value of a parameter, of a body
// and of a response is rendered with `toRubyDataValue`, which inserts
// each model that the value names.
export const rubyFaradayProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...rubyDataProjections,
]

export const rubyFaradayEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rubyFaradayProjections,
  // Each operation gives a method of the service of its tag. The module
  // of the services is one definition for the whole run: the first
  // operation makes it, and each later one finds it. It gets the service,
  // with the file that the engine gave it.
  transform({ context, operation, variant }) {
    const method = context.insertOperation({
      projection: ServiceMethod,
      operation,
      variant,
    })

    const { path } = new ServicesFile(context)

    const existing = context.findDefinition({
      name: SERVICES_NAME,
      exportPath: path,
    })

    const services = existing?.value instanceof Services
      ? existing.value
      : defineAndRegister(context, {
        identifier: createModule(SERVICES_NAME),
        value: new Services({ context }),
        destinationPath: path,
      }).value

    services.add({ operation, path: method.toExportPath() })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
