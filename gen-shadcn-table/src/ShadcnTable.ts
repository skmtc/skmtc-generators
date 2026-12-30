import { createVariable } from '@skmtc/lang-typescript'
import invariant from 'tiny-invariant'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TanstackColumns } from './TanstackColumns.ts'
import { TanstackQuery, toListKeyAndItem } from '@skmtc/gen-tanstack-query-supabase-zod'
import { ShadcnTableBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ListAccess } from './ListAccess.ts'
import { RequiredParams } from './RequiredParams.ts'
import { HookArgument } from './HookArgument.ts'
import { TableDescription } from './TableDescription.ts'
import { TableTitle } from './TableTitle.ts'

export class ShadcnTable extends ShadcnTableBase {
  columnsName: string
  clientName: string
  requiredParams: RequiredParams
  /** `nothing` when the operation has no parameter, and the hook so takes no argument. */
  hookArgument: Maybe<HookArgument>
  /** `nothing` when the response is the list. */
  listAccess: Maybe<ListAccess>
  title: Maybe<TableTitle>
  /** Not `description`: the definition of the projection writes that field as its JSDoc. */
  tableDescription: Maybe<TableDescription>
  /** Whether there is a title or a description, and so a `div` around them. */
  hasHeading: boolean

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const { schema, key } = toListKeyAndItem(operation)

    this.listAccess = key.length > 0 ? new Present(new ListAccess({ context, key })) : nothing

    const listItem = schema.resolve()

    invariant(listItem.type === 'object', 'Expected object type')

    this.columnsName = this.insert({ projection: TanstackColumns, operation, noExport: true }).toName()

    this.clientName = this.insert({ projection: TanstackQuery, operation }).toName()

    this.requiredParams = new RequiredParams({
      context,
      operation,
      settings: {
        ...settings,
        identifier: createVariable('params')
      }
    })

    this.hookArgument = isEmpty(operation.toParametersObject().properties)
      ? nothing
      : new Present(new HookArgument({ context, names: this.requiredParams.names }))

    const table = settings.enrichments.subject.map(({ table }) => table)

    this.title = table.map(({ title }) => title).map(text => new TableTitle({ context, text }))
    this.tableDescription = table
      .map(({ description }) => description)
      .map(text => new TableDescription({ context, text }))
    this.hasHeading = !this.title.isNothing() || !this.tableDescription.isNothing()

    this.register({
      imports: {
        '@/components/data-table/data-table.tsx': ['DataTable']
      }
    })
  }

  override toString(): string {
    return `(${this.requiredParams}) => {
  const { data } = ${this.clientName}(${this.hookArgument})

  console.log("${this.clientName}", data)

  return (
  <div className="flex flex-col gap-4 p-4 w-full">
    ${this.hasHeading ? `<div className="flex flex-col gap-2">` : ''}
      ${this.title}
      ${this.tableDescription}
    ${this.hasHeading ? `</div>` : ''}
    <DataTable
      columns={${this.columnsName}}
      data={data${this.listAccess} ?? []}
    />
  </div>
  )
}`
  }
}
