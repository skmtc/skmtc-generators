import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { handleKey, toParameterVariable } from '@skmtc/lang-typescript'

type HeaderEntryArgs = {
  context: GenerateContextType
  name: string
}

/**
 * One header parameter. A header is a string on the wire, so the value is
 * sent as one, and a value that is left out is not sent: `fetch` would send
 * `undefined` as the text "undefined".
 */
export class HeaderEntry extends SnippetBase {
  name: string

  constructor({ context, name }: HeaderEntryArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    const variable = toParameterVariable(this.name)

    return `...(${variable} === undefined ? {} : { ${handleKey(this.name)}: String(${variable}) })`
  }
}
