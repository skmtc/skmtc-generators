import { ResponseParse } from './ResponseParse.ts'
import { ResponseVoid } from './ResponseVoid.ts'
import { FunctionParameter, toPathTemplate } from '@skmtc/lang-typescript'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { capitalize } from '@skmtc/core/strings'
import { TsProjection } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class PaginatedQueryFn extends TanstackQueryBase {
  parameter: FunctionParameter
  read: ResponseParse | ResponseVoid

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.read = operation
      .toSuccessSchema()
      .map(ref => this.insert({ projection: ZodProjection, ref }))
      .map(model => new ResponseParse({ context, schemaName: model.toName() }))
      .valueOr(new ResponseVoid({ context }))

    const typeDefinition = this.insert({ projection: TsProjection, schema: operation.toParametersObject(), name: `${capitalize(settings.identifier.name)}Args` })

    this.parameter = new FunctionParameter({
      typeDefinition: typeDefinition.definition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    this.register({
      imports: { '@/lib/supabase': ['supabase'] }
    })
  }

  override toString(): string {
    const { path, method } = this.operation

    return `async () => {
      const { data, error } = await supabase.functions.invoke(\`${toPathTemplate(path)}\`, {
        method: '${method.toUpperCase()}',
      })

      if (error) {
        throw error
      }

      ${this.read}
    }`
  }
}
