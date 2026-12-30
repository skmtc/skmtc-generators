// deno-lint-ignore-file skmtc/no-template-imports -- test code, not generator output: each constant is the whole text of a hand-written file, which a typecheck test writes to disk
/**
 * Files that a project writes by hand beside generated output, as source
 * text, for more than one package. A typecheck test writes them next to a
 * run's artifacts.
 */

/**
 * `src/lib/supabase.ts`: the Supabase client that the generated hooks of
 * `gen-tanstack-query-supabase-zod` import as `@/lib/supabase`. Needs
 * `@supabase/supabase-js` in the import map.
 */
export const supabaseClient = `import { createClient } from '@supabase/supabase-js'

export const supabase = createClient('http://localhost', 'key')
`

/**
 * Typed stubs of the shadcn components (https://ui.shadcn.com) that the output
 * of `gen-shadcn-form`, `gen-shadcn-select` and `gen-shadcn-table` imports
 * from `@/components/ui/`, keyed by their path under the project. Each one
 * has the props of the shadcn source that the output uses, and renders
 * nothing. Add a prop here when the output starts to pass it. Needs `react` in the
 * import map, mapped to `npm:@types/react`, and `react-hook-form`.
 */
export const shadcnUi: Record<string, string> = {
  'src/components/ui/form.tsx': `import type { ComponentProps, ReactNode } from 'react'
import { type ControllerProps, type FieldPath, type FieldValues, FormProvider } from 'react-hook-form'

export const Form = FormProvider

export const FormField = <V extends FieldValues, N extends FieldPath<V>>(_props: ControllerProps<V, N>): ReactNode => null
export const FormItem = (_props: ComponentProps<'div'>): ReactNode => null
export const FormControl = (_props: ComponentProps<'div'>): ReactNode => null
export const FormLabel = (_props: ComponentProps<'label'>): ReactNode => null
export const FormMessage = (_props: ComponentProps<'p'>): ReactNode => null
`,
  'src/components/ui/select.tsx': `import type { ComponentProps, ReactNode } from 'react'

type SelectProps = {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  children?: ReactNode
}

export const Select = (_props: SelectProps): ReactNode => null
export const SelectItem = (_props: ComponentProps<'div'> & { value: string }): ReactNode => null
export const SelectTrigger = (_props: ComponentProps<'button'>): ReactNode => null
export const SelectValue = (_props: { placeholder?: ReactNode }): ReactNode => null
export const SelectContent = (_props: ComponentProps<'div'>): ReactNode => null
`,
  'src/components/ui/button.tsx': `import type { ComponentProps, ReactNode } from 'react'

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  size?: 'default' | 'sm' | 'lg' | 'icon' | 'icon-sm' | 'icon-lg'
}

export const Button = (_props: ButtonProps): ReactNode => null
`,
  'src/components/ui/table.tsx': `import type { ComponentProps, ReactNode } from 'react'

export const TableRow = (_props: ComponentProps<'tr'>): ReactNode => null
export const TableCell = (_props: ComponentProps<'td'>): ReactNode => null
`
}

/**
 * The import map of React, React Hook Form, its lenses and the stubs of
 * {@link shadcnUi}, for the output
 * of the three shadcn generators. Each `@/components/…` that the output names
 * with no extension maps to its file.
 */
export const shadcnImports: Record<string, string> = {
  react: 'npm:@types/react@19.3.4',
  'react/jsx-runtime': 'npm:@types/react@19.3.4/jsx-runtime',
  'react-hook-form': 'npm:react-hook-form@7.94.0',
  '@hookform/lenses': 'npm:@hookform/lenses@0.10.0',
  '@/components/ui/form': './src/components/ui/form.tsx',
  '@/components/ui/select': './src/components/ui/select.tsx',
  '@/components/ui/button': './src/components/ui/button.tsx',
  '@/components/ui/table': './src/components/ui/table.tsx'
}

/** The JSX settings of the output of the three shadcn generators. */
export const shadcnCompilerOptions: Record<string, string> = { jsx: 'react-jsx', jsxImportSource: 'react' }

