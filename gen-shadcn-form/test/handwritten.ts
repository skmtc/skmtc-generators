/**
 * The files a project writes by hand beside the generated forms, as source
 * text, keyed by their path under the project. The typecheck test writes them
 * next to a run's artifacts.
 *
 * The fields are not in shadcn: the project writes them. Each one takes the
 * `lens` of its value, as `lensInputModuleType` of `@skmtc/core/ModuleSelect`
 * has it, and renders nothing. A field of a number is generic, because
 * `Lens` is invariant and an enum of numbers is not `number`.
 */
export const fields: Record<string, string> = {
  'src/components/fields/string-field.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export const StringField = (_props: { lens: Lens<string>; label?: string }): ReactNode => null
`,
  'src/components/fields/checkbox-field.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export const CheckboxField = (_props: { lens: Lens<boolean>; label?: string }): ReactNode => null
`,
  'src/components/fields/integer-field.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export const IntegerField = <V extends number>(_props: { lens: Lens<V>; label?: string }): ReactNode => null
`,
  'src/components/fields/number-field.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export const NumberField = <V extends number>(_props: { lens: Lens<V>; label?: string }): ReactNode => null
`,
  'src/components/fields/select-field.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export const SelectField = <V extends string>(_props: { lens: Lens<V>; label?: string; children: ReactNode }): ReactNode =>
  null
`,
  'src/components/fields/list-input.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'

export type RenderRowProps = { row: { id: string }; index: number; remove: (index: number) => void }

type ListInputProps<Item> = {
  label: string
  lens: Lens<Item[]>
  headers: string[]
  itemName: string
  renderRow: (props: RenderRowProps) => ReactNode
}

export const ListInput = <Item,>(_props: ListInputProps<Item>): ReactNode => null
`
}

/**
 * The two inputs that the enrichments of the typecheck test name, for the
 * union properties `decoration` and `delivery`: a form has no field of its
 * own for a union (#263).
 */
export const customInputs: Record<string, string> = {
  'src/components/inputs/decoration-input.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'
import type { Decoration } from '@/types/decoration.generated.ts'

export const DecorationInput = (_props: { lens: Lens<Decoration> }): ReactNode => null
`,
  'src/components/inputs/delivery-input.tsx': `import type { ReactNode } from 'react'
import type { Lens } from '@hookform/lenses'
import type { NewOrderPropertiesDelivery } from '@/types/newOrderPropertiesDelivery.generated.ts'

export const DeliveryInput = (_props: { lens: Lens<NewOrderPropertiesDelivery> }): ReactNode => null
`
}
