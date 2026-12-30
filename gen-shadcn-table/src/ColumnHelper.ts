import invariant from 'tiny-invariant'
import { TsProjection } from '@skmtc/gen-typescript'
import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs
} from '@skmtc/core/oasOperationTypes'
import { toListKeyAndItem } from '@skmtc/gen-tanstack-query-supabase-zod'
import { ShadcnTableBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

/** `createColumnHelper<Cake>()`: what makes the columns of a table, for the type of its rows. */
export class ColumnHelper extends ShadcnTableBase {
  /** The name of the type of a row. */
  rowTypeName: string

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const { schema } = toListKeyAndItem(operation)

    // The parser makes each object a component.
    invariant(schema.isRef(), 'Expected the item of the list to be a model')

    this.rowTypeName = this.insert({ projection: TsProjection, ref: schema }).toName()

    this.register({ imports: { '@tanstack/react-table': ['createColumnHelper'] } })
  }

  static override toIdentifierName(_args: ToOasOperationIdentifierNameArgs<EnrichmentSchema>): string {
    return 'columnHelper'
  }

  override toString(): string {
    return `createColumnHelper<${this.rowTypeName}>()`
  }
}
