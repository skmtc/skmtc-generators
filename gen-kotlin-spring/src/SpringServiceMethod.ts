import type { OasOperationProjectionConstructorArgs } from '@skmtc/core'
import { KtFunctionValue, toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toApiExportPath, toApiTag } from './apiFile.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod } from './lib.ts'
import { toDescription, toMethodName, toOperationParameters, toReturnType } from './operationParts.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringServiceMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toIndex: () => SpringServiceInterface,
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One abstract `fun` on the `<Tag>Service` interface: the operation's
 * inputs as plain parameters, optional ones defaulting to `null`, and its
 * success body as the return type. KDoc from the summary.
 */
export class SpringServiceMethod extends SpringServiceMethodBase {
  description: string | undefined
  signature: KtFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = this
    const destinationPath = this.settings.exportPath

    this.description = toDescription(operation)
    this.signature = new KtFunctionValue({
      parameters: toOperationParameters({ context, operation, destinationPath, withBindings: false })
        .map(({ name, type, optional }) => ({
          name,
          type,
          defaultValue: optional ? 'null' : undefined
        })),
      returnType: toReturnType({ context, operation, destinationPath })
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}
