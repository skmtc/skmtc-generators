import { FunctionParameter, toPathTemplate } from '@skmtc/lang-typescript'
import { capitalize, decapitalize } from '@skmtc/core/strings'
import { OasVoid } from '@skmtc/core/OasVoid'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TsProjection } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class MutationFn extends TanstackQueryBase {
  parameter: FunctionParameter
  zodResponseName: string
  tsResponseName: string
  tsArgsName: string

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const parametersObject = operation.toParametersObject()

    const bodySchema = operation.requestBody?.resolve().toSchema()

    const parametersWithBody = bodySchema === undefined
      ? parametersObject
      : parametersObject.addProperty({ name: 'body', schema: bodySchema, required: true })

    const typeDefinition = this.insertNormalizedModel(TsProjection, {
      schema: parametersWithBody,
      fallbackName: `${capitalize(settings.identifier.name)}Args`
    })

    this.tsArgsName = typeDefinition.identifier.name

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

    const tsResponse = this.insertNormalizedModel(TsProjection, {
      schema: operation.toSuccessResponse()?.resolve().toSchema() ?? OasVoid.empty(),
      fallbackName: `${capitalize(settings.identifier.name)}Response`
    })

    this.tsResponseName = tsResponse.identifier.name

    this.register({
      imports: { '@/lib/supabase': ['supabase'] }
    })
  }

  override toString(): string {
    return `async (${this.parameter}) => {      
      const { data, error } = await supabase.functions.invoke(\`${toPathTemplate(
        this.operation.path
      )}\`, {
        method: '${this.operation.method.toUpperCase()}',
        ${this.parameter.hasProperty('body') ? 'body,' : ''}
      })

      if (error) {
        throw error
      }

      return ${this.zodResponseName}.parse(data)
    }`
  }
}
