import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs,
} from '@skmtc/core/oasOperationTypes'
import type { TsIdentifierType } from '@skmtc/lang-typescript'
import { HonoBase, type RouteOptions, toHandlerTypeName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { HandlerInput } from './HandlerInput.ts'
import { HandlerResult } from './HandlerResult.ts'

/**
 * `(input: GetApiUsersIdInput) => GetApiUsersIdResult | Promise<GetApiUsersIdResult>`:
 * the type a hand-written handler is declared with. It is in the file of the
 * route, after the two types it names.
 */
export class HandlerType extends HonoBase {
  inputName: string
  resultName: string

  constructor(
    { context, operation, settings, options }: OasOperationProjectionConstructorArgs<
      EnrichmentSchema,
      RouteOptions
    >,
  ) {
    super({ context, operation, settings, options })

    const { variant } = settings

    this.inputName = this.insert({ projection: HandlerInput, operation, variant, options })
      .toName()
    this.resultName = this.insert({ projection: HandlerResult, operation, variant, options })
      .toName()
  }

  static override toIdentifierName(
    { operation, options }: ToOasOperationIdentifierNameArgs<EnrichmentSchema, RouteOptions>,
  ): string {
    return toHandlerTypeName({ operation, options })
  }

  static override toIdentifierType(): TsIdentifierType {
    return { type: 'type' }
  }

  override toString(): string {
    return `(input: ${this.inputName}) => ${this.resultName} | Promise<${this.resultName}>`
  }
}
