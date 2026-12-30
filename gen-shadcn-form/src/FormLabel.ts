import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type FormLabelArgs = {
  context: GenerateContextType
  label: string
  destinationPath: WorkspacePath
}

/** `<FormLabel>Address</FormLabel>`: the heading of a group of fields. */
export class FormLabel extends TsSnippet {
  label: string
  destinationPath: WorkspacePath
  constructor({ context, label, destinationPath }: FormLabelArgs) {
    super({ context })

    this.label = label
    this.destinationPath = destinationPath

    this.register({
      imports: {
        '@/components/ui/form': ['FormLabel']
      },
      destinationPath
    })
  }

  override toString() {
    return `<FormLabel>${this.label}</FormLabel>`
  }
}
