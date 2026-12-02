import { List, type ListObject } from '@skmtc/lang-typescript'
import { ShadcnSelectApiBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'

export class PathParams extends ShadcnSelectApiBase {
  pathParamsTsName: string
  isEmpty: boolean
  destructuredPathParams: ListObject<string>
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const params = operation.toParametersObject(['path'])

    this.isEmpty = isEmpty(params?.properties ?? {})

    const tableName = ShadcnSelectApiBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    this.pathParamsTsName = capitalize(`${tableName}PathParams`)

    if (!this.isEmpty) {
      const pathParams = this.insertNormalizedModel(TsProjection, {
        schema: params,
        fallbackName: this.pathParamsTsName
      })

      this.destructuredPathParams = List.fromKeys(
        pathParams.value.objectProperties?.properties
      ).toObjectPlain()
    } else {
      this.destructuredPathParams = List.toObject([])
    }
  }

  override toString(): string {
    return this.isEmpty ? '' : `${this.destructuredPathParams}:${this.pathParamsTsName}`
  }
}
