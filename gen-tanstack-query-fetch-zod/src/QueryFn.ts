import { toPathTemplate, FunctionParameter } from '@skmtc/lang-typescript'
import { capitalize, decapitalize } from '@skmtc/core/strings'
import { OasVoid } from '@skmtc/core/OasVoid'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { ZodProjection } from '@skmtc/gen-zod'

export class QueryFn extends TanstackQueryBase {
  zodResponseName: string
  parameter: FunctionParameter

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const typeDefinition = this.insertNormalizedModel(TsProjection, {
      schema: operation.toParametersObject(),
      fallbackName: `${capitalize(settings.identifier.name)}Args`
    })

    this.parameter = new FunctionParameter({
      typeDefinition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    const zodResponse = this.insertNormalizedModel(ZodProjection, {
      schema: operation.toSuccessResponse()?.resolve().toSchema() ?? OasVoid.empty(),
      fallbackName: `${decapitalize(settings.identifier.name)}Response`
    })

    this.zodResponseName = zodResponse.identifier.name
  }

  override toString(): string {
    const { path, method } = this.operation

    return `async () => {
      const res = await fetch(\`${toPathTemplate(path)}\`, {
        method: '${method.toUpperCase()}'
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      const data = await res.json()

      return ${this.zodResponseName}.parse(data)
    }`
  }
}
