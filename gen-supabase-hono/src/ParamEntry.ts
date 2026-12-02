import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { sanitize, toParameterVariable } from '@skmtc/lang-typescript'

type ParamEntryArgs = {
  context: GenerateContextType
  name: string
}

/**
 * One parameter in `const {…} = c.req.param()`, in `const {…} = c.req.query()`
 * or in the service's `params`: its name in the document as the key, and the
 * variable that holds its value. When the two are the same, it is the name
 * alone.
 */
export class ParamEntry extends SnippetBase {
  name: string
  variable: string

  constructor({ context, name }: ParamEntryArgs) {
    super({ context })

    this.name = name
    this.variable = toParameterVariable(name)
  }

  override toString(): string {
    return this.variable === this.name
      ? this.name
      : `${sanitize(this.name, { type: 'property' })}: ${this.variable}`
  }
}
