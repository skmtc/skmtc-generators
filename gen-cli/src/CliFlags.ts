import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'

/** Arguments for {@link CliFlags}. */
type CliFlagsArgs = {
  context: GenerateContextType
  /** The long name, in kebab-case. */
  cliName: string
  /** One letter, or `undefined` for no short form. */
  short: Maybe<string>
  /** Whether the option takes a value. A boolean flag does not. */
  takesValue: boolean
}

/** `-z, --zone <value>`: the flags string of a commander option, without its quotes. */
export class CliFlags extends TsSnippet {
  cliName: string
  short: Maybe<string>
  takesValue: boolean

  constructor({ context, cliName, short, takesValue }: CliFlagsArgs) {
    super({ context })

    this.cliName = cliName
    this.short = short
    this.takesValue = takesValue
  }

  override toString(): string {
    const short = this.short.map((letter: string) => `-${letter}, `)
    const placeholder = this.takesValue ? ' <value>' : ''

    return `${short}--${this.cliName}${placeholder}`
  }
}
