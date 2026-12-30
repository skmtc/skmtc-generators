import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { FunctionParameter, handleKey, toStringLiteral } from '@skmtc/lang-typescript'
import { TanstackQuery } from '@skmtc/gen-tanstack-query-supabase-zod'
import { CustomValue } from '@skmtc/core/CustomValue'
import { capitalize } from '@skmtc/core/strings'
import { TsProjection } from '@skmtc/gen-typescript'
import { ShadcnFormBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import invariant from 'tiny-invariant'
import { ZodProjection } from '@skmtc/gen-zod'
import { FormDescription } from './FormDescription.ts'
import { FormFields } from './FormFields.ts'
import { FormTitle } from './FormTitle.ts'
import { ShadcnFormDemo } from './ShadcnFormDemo.ts'

export class ShadcnForm extends ShadcnFormBase {
  parameter: FunctionParameter
  clientName: string
  tsRequestBodyName: string
  zodRequestBodyName: string
  fields: FormFields
  formValuesType: string
  requiredMask: string
  title: Maybe<FormTitle>
  /** Not `description`: the definition of the projection writes that field as its JSDoc. */
  formDescription: Maybe<FormDescription>
  /** Whether there is a title or a description, and so a `div` around them. */
  hasHeading: boolean
  submitLabel: string

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const requestBody = operation.toRequestBodySchema().valueOrElse(() => {
      throw new Error('Request body is required')
    })

    const tsRequestBody = this.insert({ projection: TsProjection, ref: requestBody })

    this.tsRequestBodyName = tsRequestBody.toName()

    const zodRequestBody = this.insert({ projection: ZodProjection, ref: requestBody })

    this.zodRequestBodyName = zodRequestBody.toName()

    invariant(requestBody.resolve().type === 'object', 'Schema must be an object')

    this.fields = new FormFields({ context, operation, settings })

    this.formValuesType = toFormValuesType(this.tsRequestBodyName, this.fields)
    this.requiredMask = toRequiredMask(this.fields)

    const { subject } = settings.enrichments

    this.title = subject.map(({ title }) => title).map(text => new FormTitle({ context, text }))
    this.formDescription = subject
      .map(({ description }) => description)
      .map(text => new FormDescription({ context, text }))
    this.hasHeading = !this.title.isNothing() || !this.formDescription.isNothing()
    this.submitLabel = subject.map(({ submitLabel }) => submitLabel).valueOr('Submit')

    const formArgsSchema = operation
      .toParametersObject()
      .addProperty({
        name: 'defaultValues',
        schema: new CustomValue({ context, value: this.formValuesType }),
        required: false
      })
      .addProperty({
        name: 'onSuccess',
        schema: new CustomValue({ context, value: `() => void` }),
        required: false
      })

    const typeDefinition = this.insert({ projection: TsProjection, schema: formArgsSchema, name: `${settings.identifier.name}Props` })

    this.parameter = new FunctionParameter({ name: 'props', typeDefinition: typeDefinition.definition, required: true })

    this.clientName = this.insert({ projection: TanstackQuery, operation }).toName()

    this.insert({ projection: TsProjection, schema: operation.toParametersObject(['path']), name: capitalize(`${settings.identifier.name}PathParams`) })

    const demo = context.toOperationContentSettings({
      projection: ShadcnFormDemo,
      operation,
      variant: settings.variant
    })

    this.registerInto(demo.exportPath, {
      imports: {
        [this.settings.exportPath]: [this.settings.identifier.name]
      }
    })

    this.register({
      imports: {
        '@hookform/resolvers/zod': ['zodResolver'],
        'react-hook-form': ['useForm'],
        '@/components/ui/form': ['Form'],
        '@/components/ui/button': ['Button'],
        '@hookform/lenses': ['useLens'],
        react: ['useEffect']
      }
    })
  }

  override toString(): string {
    return `(${this.parameter}) => {
  const form = useForm<${this.formValuesType}>({
    resolver: zodResolver(${this.zodRequestBodyName}.required(${this.requiredMask})),
    defaultValues: props.defaultValues
  })

  const lens = useLens(form)

  const mutator = ${this.clientName}()

  useEffect(() => {
    if (mutator.isSuccess && props.onSuccess) {
      props.onSuccess()
    }
  }, [mutator.isSuccess])

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((body, event) => {
        event?.preventDefault()

        mutator.mutate({ ...props, body })
      })} className="flex flex-col flex-1 gap-4 p-4">
        ${this.hasHeading ? `<div className="flex flex-col gap-2">` : ''}
          ${this.title}
          ${this.formDescription}
        ${this.hasHeading ? `</div>` : ''}

        ${this.fields}

        <Button type="submit">${this.submitLabel}</Button>
      </form>
    </Form>
  )
}
`
  }
}

/**
 * The type of the form's values: every property of the body is required. A
 * property with no field stays as the body has it, as no one can fill it in.
 */
const toFormValuesType = (bodyName: string, { keptNames, cutNames }: FormFields): string => {
  if (cutNames.length === 0) {
    return `Required<${bodyName}>`
  }

  // Not `Omit`, which loses the named keys of a body with an index signature
  return keptNames.length === 0
    ? bodyName
    : `${bodyName} & Required<Pick<${bodyName}, ${keptNames.map(name => toStringLiteral(name)).join(' | ')}>>`
}

/** The argument of the resolver's `.required()`, which requires the same properties. */
const toRequiredMask = ({ keptNames, cutNames }: FormFields): string => {
  return cutNames.length === 0
    ? ''
    : `{${new List(keptNames.map(name => new List([handleKey(name), 'true'], ': ')))}}`
}
