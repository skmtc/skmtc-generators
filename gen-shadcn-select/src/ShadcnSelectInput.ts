import { FunctionParameter, createVariable } from '@skmtc/lang-typescript'
import invariant from 'tiny-invariant'
import { List } from '@skmtc/core/List'
import { isEmpty } from '@skmtc/core/isEmpty'
import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TanstackQuery, toListKeyAndItem } from '@skmtc/gen-tanstack-query-supabase-zod'
import { ShadcnSelectApiBase } from './base.ts'
import { toProperties, type EnrichmentSchema } from './enrichments.ts'
import { RequiredParams } from './RequiredParams.ts'
import { CustomValue } from '@skmtc/core/CustomValue'
import { TsProjection } from '@skmtc/gen-typescript'
import { FormattedOption } from './FormattedOption.ts'
import { InputOption } from './InputOption.ts'
import { ListAccess } from './ListAccess.ts'
import { HookArgument } from './HookArgument.ts'

export class ShadcnSelectInput extends ShadcnSelectApiBase {
  clientName: string
  /** `nothing` when the operation has no parameter, and the hook so takes no argument. */
  hookArgument: Maybe<HookArgument>
  parameter: FunctionParameter
  option: InputOption | FormattedOption
  itemName: string
  /** `nothing` when the response is the list. */
  listAccess: Maybe<ListAccess>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const { schema, key } = toListKeyAndItem(operation)

    this.listAccess = key.length > 0 ? new Present(new ListAccess({ context, key })) : nothing

    const listItem = schema.resolve()

    invariant(listItem.type === 'object', 'Expected object type')

    this.clientName = this.insert({ projection: TanstackQuery, operation }).toName()

    this.itemName = 'item'

    const moduleSelect = settings.enrichments.subject.map(({ input }) => input.moduleSelect)

    const properties = moduleSelect.map(({ schemaPath }) => toProperties(schemaPath)).valueOr([])

    // TODO: Create helper function to safely serialize the accessor path
    const accessor = new List([this.itemName, ...(properties.length > 0 ? properties : ['id'])], '.')

    this.option = moduleSelect
      .map(({ module }) => Maybe.fromUndefined(module))
      .map(
        formatter =>
          new FormattedOption({ context, formatter, accessor, destinationPath: settings.exportPath })
      )
      .valueOrElse(() => new InputOption({ context, accessor }))

    const requiredParams = new RequiredParams({
      context,
      operation,
      settings: {
        ...settings,
        identifier: createVariable('params')
      }
    })

    const inputPropsSchema = requiredParams.params
      .addProperty({
        name: 'onChange',
        schema: new CustomValue({ context, value: `(value: string) => void` }),
        required: true
      })
      .addProperty({
        name: 'value',
        schema: new CustomValue({ context, value: `string` }),
        required: true
      })
      .addProperty({
        name: 'placeholder',
        schema: new CustomValue({ context, value: `string` }),
        required: false
      })

    const typeDefinition = this.insert({ projection: TsProjection, schema: inputPropsSchema, name: `${settings.identifier.name}Props` })

    this.parameter = new FunctionParameter({ name: 'props', typeDefinition: typeDefinition.definition, required: true })

    this.hookArgument = isEmpty(operation.toParametersObject().properties)
      ? nothing
      : new Present(new HookArgument({ context, names: requiredParams.names }))

    this.register({
      imports: {
        '@/components/ui/select.tsx': [
          'SelectItem',
          'Select',
          'SelectContent',
          'SelectTrigger',
          'SelectValue'
        ]
      }
    })
  }

  override toString(): string {
    return `(${this.parameter}) => {


  const { data } = ${this.clientName}(${this.hookArgument})

  return (
    <Select onValueChange={props.onChange} defaultValue={props.value}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={props.placeholder} />
      </SelectTrigger>
      <SelectContent>{data${this.listAccess}?.map(item => (
        <SelectItem key={item.id} value={String(item.id)}>
          ${this.option}
        </SelectItem>
      ))}</SelectContent>
    </Select>
  )
}`
  }
}
