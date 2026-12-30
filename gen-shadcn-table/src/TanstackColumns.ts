import { List } from '@skmtc/core/List'
import { Maybe } from '@skmtc/core/Nothing'
import { TsProjection } from '@skmtc/gen-typescript'
import invariant from 'tiny-invariant'
import { ColumnHelper } from './ColumnHelper.ts'
import { TableColumn } from './TableColumn.ts'
import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs
} from '@skmtc/core/oasOperationTypes'
import { toListKeyAndItem } from '@skmtc/gen-tanstack-query-supabase-zod'
import { ShadcnTableBase } from './base.ts'
import { toProperties, type EnrichmentSchema } from './enrichments.ts'

export class TanstackColumns extends ShadcnTableBase {
  columns: List<TableColumn>
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const { schema } = toListKeyAndItem(operation)

    invariant(schema.resolve().type === 'object', 'Expected object type')
    // The parser makes each object a component.
    invariant(schema.isRef(), 'Expected the item of the list to be a model')

    // The file imports the type of a row, with no column too.
    this.insert({ projection: TsProjection, ref: schema })

    this.columns = List.from(
      settings.enrichments.subject.map(({ table }) => table).map(({ columns }) => columns),
      ({ label, moduleSelect }) =>
        new TableColumn({
          context,
          label,
          formatter: Maybe.fromUndefined(moduleSelect.module),
          accessorPath: toProperties(moduleSelect.schemaPath),
          helperName: this.insert({ projection: ColumnHelper, operation, noExport: true }).toName(),
          destinationPath: settings.exportPath
        })
    )

    this.register({
      imports: {
        '@/components/data-table/data-table-column-header': ['DataTableColumnHeader']
      }
    })
  }

  static override toIdentifierName(_args: ToOasOperationIdentifierNameArgs<EnrichmentSchema>): string {
    return 'columns'
  }

  override toString(): string {
    return `[${this.columns}]`
  }
}
