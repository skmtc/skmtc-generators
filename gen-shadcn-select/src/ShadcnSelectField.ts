import { ShadcnSelectApiBase } from './base.ts'
import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs
} from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'
import { ShadcnSelectFieldProps } from './ShadcnSelectFieldProps.ts'
import { ShadcnSelectInput } from './ShadcnSelectInput.ts'

export class ShadcnSelectField extends ShadcnSelectApiBase {
  propsTypeName: string

  selectName: string

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.selectName = this.insert({ projection: ShadcnSelectInput, operation }).toName()

    this.propsTypeName = this.insert({ projection: ShadcnSelectFieldProps, operation }).toName()

    this.register({
      imports: {
        '@/components/ui/form': [
          'FormField',
          'FormItem',
          'FormLabel',
          'FormControl',
          'FormMessage'
        ],
        '@hookform/lenses': ['Lens']
      }
    })
  }

  static override toIdentifierName({
    operation,
    enrichments,
    variant
  }: ToOasOperationIdentifierNameArgs<EnrichmentSchema>): string {
    const name = ShadcnSelectApiBase.toIdentifierName({ operation, enrichments, variant })

    return `${name}Field`
  }

  override toString(): string {
    return `({
  label,
  lens,
  placeholder,
  ...pathParams
}: ${this.propsTypeName}) => {
  if(!lens) {
    return null
  }

  const { control, name } = lens.interop()

  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { onChange, value } }) => (
        <FormItem className="flex flex-col gap-2 px-px">
          {label && <FormLabel>{label}</FormLabel>}
          <FormControl>
            <${this.selectName}
              {...pathParams}
              onChange={onChange}
              value={value}
              placeholder={placeholder}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}`
  }
}
