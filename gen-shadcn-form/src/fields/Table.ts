import { List } from '@skmtc/core/List'
import { TsSnippet, toStringLiteral } from '@skmtc/lang-typescript'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { Maybe } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { OasObject } from '@skmtc/core/OasObject'
import { getLabel, schemaToField } from '../schemaToField.ts'
import { openModel, repeatsModel, type OpenModels } from '../openModels.ts'
import { LabelProp } from './LabelProp.ts'
import { toTsValue } from '@skmtc/gen-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** The last cell of a row: the button that removes the row. */
const REMOVE_CELL = `<TableCell className="px-1"><Button type="button" size="sm" variant="ghost" onClick={() => remove(index)}>
        <X className="h-3.5 w-3.5" />
      </Button></TableCell>`

type TableArgs = {
  context: GenerateContextType
  schema: OasSchema | OasRef<'schema'>
  name: string
  /** The property that holds the list: the label of a table with no `x-label`. */
  propertyName: string
  label: Maybe<string>
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

export class Table extends TsSnippet {
  constructor({
    context,
    label,
    schema,
    name,
    propertyName,
    isRequired,
    destinationPath,
    topLevelSchema,
    openModels
  }: TableArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    const resolvedSchema = schema.resolve()

    const rowModels = openModel({ schema, openModels })
    const tableLabel = label.or(getLabel({ schema: resolvedSchema, name: propertyName })).valueOr(propertyName)

    return resolvedSchema.type === 'object'
      ? new ObjectTable({
          context,
          schema: resolvedSchema,
          name,
          label: tableLabel,
          destinationPath,
          isRequired,
          topLevelSchema,
          openModels: rowModels
        })
      : new SimpleTable({
          context,
          schema: resolvedSchema,
          name,
          propertyName,
          label: tableLabel,
          destinationPath,
          isRequired,
          topLevelSchema,
          openModels: rowModels
        })
  }
}

type SimpleTableArgs = {
  context: GenerateContextType
  schema: OasSchema
  name: string
  /** The property that holds the list. */
  propertyName: string
  label: string
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

export class SimpleTable extends TsSnippet {
  name: string
  headers: List
  label: LabelProp
  rowRender: TableObjectRowRender

  constructor({
    context,
    label,
    schema,
    name,
    propertyName,
    isRequired,
    destinationPath,
    topLevelSchema,
    openModels
  }: SimpleTableArgs) {
    super({ context })

    const parentSchema = schema.resolve()

    this.label = new LabelProp({ context, label })

    this.headers = new List([`'temp'`])

    this.name = name

    this.rowRender = new SimpleTableRowRender({
      context,
      parentName: name,
      propertyName,
      destinationPath,
      parentSchema,
      isRequired,
      topLevelSchema,
      openModels
    })

    this.register({
      imports: {
        '@/components/fields/list-input': ['ListInput']
      },
      destinationPath
    })
  }

  override toString() {
    return `<ListInput
      ${this.label}
      lens={lens.focus(\`${this.name}\`).defined()}
      headers={[${this.headers}]}
      itemName="${this.name}"
      renderRow={${this.rowRender}}
    />`
  }
}

type ObjectTableArgs = {
  context: GenerateContextType
  schema: OasObject
  name: string
  label: string
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

export class ObjectTable extends TsSnippet {
  name: string
  headers: List
  label: LabelProp
  rowRender: TableObjectRowRender

  constructor({
    context,
    label,
    schema: parentSchema,
    name,
    isRequired,
    destinationPath,
    topLevelSchema,
    openModels
  }: ObjectTableArgs) {
    super({ context })

    // The headers and the cells both come from `items`, so a column that would
    // repeat a model is left out of both.
    const items = Object.entries(parentSchema.properties).filter(
      ([, schema]) => !repeatsModel({ schema, openModels })
    )

    this.label = new LabelProp({ context, label })

    this.headers = new List(
      items.map(([name, schema]) => toStringLiteral(getLabel({ schema, name }).valueOr(name)))
    )

    this.name = name

    this.rowRender = new TableObjectRowRender({
      context,
      parentName: name,
      destinationPath,
      parentSchema,
      items,
      isRequired,
      topLevelSchema,
      openModels
    })

    this.register({
      imports: {
        '@/components/fields/list-input': ['ListInput']
      },
      destinationPath
    })
  }

  override toString() {
    return `<ListInput
      ${this.label}
      lens={lens.focus(\`${this.name}\`).defined()}
      headers={[${this.headers}]}
      itemName="${this.name}"
      renderRow={${this.rowRender}}
    />`
  }
}

type SimpleTableRowRenderArgs = {
  context: GenerateContextType
  parentName: string
  /** The property that holds the list, and so the list in a cell too. */
  propertyName: string
  parentSchema: OasSchema
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

class SimpleTableRowRender extends TsSnippet {
  parentName: string
  cells: List
  rowType: TypeSystemValue
  constructor({
    context,
    parentName,
    propertyName,
    destinationPath,
    parentSchema,
    isRequired,
    topLevelSchema,
    openModels
  }: SimpleTableRowRenderArgs) {
    super({ context })

    this.parentName = parentName

    this.rowType = toTsValue({
      schema: topLevelSchema,
      destinationPath,
      required: isRequired,
      context
    })

    this.cells = new List([
      `<TableCell className="px-3">${schemaToField({
        context,
        schema: parentSchema,
        name: `${parentName}.\${index}`,
        propertyName,
        skipLabel: true,
        label: getLabel({ schema: parentSchema, name: parentName }),
        destinationPath,
        isRequired,
        topLevelSchema,
        openModels
      })}</TableCell>`,
      REMOVE_CELL
    ], '\n')

    this.register({
      imports: {
        'lucide-react': ['X'],
        '@/components/ui/button': ['Button'],
        '@/components/ui/table': ['TableCell', 'TableRow'],
        '@/components/fields/list-input': ['RenderRowProps']
      },
      destinationPath
    })
  }

  override toString() {
    return `({ row, index, remove }:RenderRowProps) => <TableRow key={row.id}>${this.cells}</TableRow>`
  }
}

type TableObjectRowRenderArgs = {
  context: GenerateContextType
  parentName: string
  parentSchema: OasObject
  items: [name: string, schema: OasSchema | OasRef<'schema'> | CustomValue][]
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

class TableObjectRowRender extends TsSnippet {
  parentName: string
  cells: List
  rowType: TypeSystemValue
  constructor({
    context,
    parentName,
    destinationPath,
    parentSchema,
    items,
    isRequired,
    topLevelSchema,
    openModels
  }: TableObjectRowRenderArgs) {
    super({ context })

    this.parentName = parentName

    this.rowType = toTsValue({
      schema: topLevelSchema,
      destinationPath,
      required: isRequired,
      context
    })

    this.cells = new List([...items.map(([name, schema]) => {
      return `<TableCell className="px-2">${schemaToField({
        context,
        schema,
        name: `${parentName}.\${index}.${name}`,
        propertyName: name,
        skipLabel: true,
        label: getLabel({ schema, name }),
        destinationPath,
        isRequired: parentSchema.required.includes(name),
        topLevelSchema,
        openModels
      })}</TableCell>`
    }), REMOVE_CELL], '\n')

    this.register({
      imports: {
        'lucide-react': ['X'],
        '@/components/ui/button': ['Button'],
        '@/components/ui/table': ['TableCell', 'TableRow'],
        '@/components/fields/list-input': ['RenderRowProps']
      },
      destinationPath
    })
  }

  override toString() {
    return `({ row, index, remove }:RenderRowProps) => <TableRow key={row.id}>${this.cells}</TableRow>`
  }
}
