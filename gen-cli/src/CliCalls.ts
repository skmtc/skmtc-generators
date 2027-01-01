import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { CliFlags } from './CliFlags.ts'
import { LIB_EXIT } from './paths.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The commander calls of a chain that need a producer: a call that a command
 * can be without, a call that repeats, and the call that registers an import.
 * A call that is always there is a line in its owner's template.
 */

/** Arguments for the snippets that hold one text. */
type CliTextArgs = {
  context: GenerateContextType
  text: string
}

/** A call that takes one text. A command with no text for it does not have the call. */
abstract class CliTextCall extends TsSnippet {
  text: string

  constructor({ context, text }: CliTextArgs) {
    super({ context })

    this.text = text
  }
}

/** `.description("...")`: the command's full help text. */
export class CliDescription extends CliTextCall {
  override toString(): string {
    return `.description(${toStringLiteral(this.text)})`
  }
}

/** `.summary("...")`: the one line that the parent's help lists. */
export class CliSummary extends CliTextCall {
  override toString(): string {
    return `.summary(${toStringLiteral(this.text)})`
  }
}

/** `.addHelpText('after', "...")`: text after the generated help. */
export class CliHelpAfter extends CliTextCall {
  override toString(): string {
    return `.addHelpText('after', ${toStringLiteral(this.text)})`
  }
}

/** Arguments for {@link CliExitOverride}. */
type CliExitOverrideArgs = {
  context: GenerateContextType
  /** The file of the command, which imports the handler. */
  destinationPath: WorkspacePath
}

/**
 * `.exitOverride(exitOnCommanderError)`: a usage error exits 2, not
 * commander's 1 (spec R35). Commander does not pass this setting to a
 * command added with `addCommand`, so every command and group has its own.
 */
export class CliExitOverride extends TsSnippet {
  constructor({ context, destinationPath }: CliExitOverrideArgs) {
    super({ context })

    this.register({ imports: { [LIB_EXIT]: ['exitOnCommanderError'] }, destinationPath })
  }

  override toString(): string {
    return '.exitOverride(exitOnCommanderError)'
  }
}

/** Arguments for {@link CliContextOption}. */
type CliContextOptionArgs = {
  context: GenerateContextType
  /** The option's long name. */
  cliName: string
  /** One letter. */
  short: Maybe<string>
  description: Maybe<string>
  /** The environment variable that gives the value when the option is not given. */
  env: string
}

/**
 * `.option('-a, --account <value>', "The account. (else CLOUDFLARE_ACCOUNT_ID)")`
 * on the program: one context parameter (spec R8).
 */
export class CliContextOption extends TsSnippet {
  flags: CliFlags
  /** The description, then the note of the environment variable, with a space between them. */
  help: List<string | CliEnvNote>

  constructor({ context, cliName, short, description, env }: CliContextOptionArgs) {
    super({ context })

    this.flags = new CliFlags({ context, cliName, short, takesValue: true })
    this.help = new List<string | CliEnvNote>([description, new CliEnvNote({ context, env })], ' ')
  }

  override toString(): string {
    return `.option('${this.flags}', ${toStringLiteral(this.help.toString())})`
  }
}

/** Arguments for {@link CliEnvNote}. */
type CliEnvNoteArgs = {
  context: GenerateContextType
  env: string
}

/** `(else CLOUDFLARE_ACCOUNT_ID)`: where a global option's value comes from when the option is not given. */
class CliEnvNote extends TsSnippet {
  env: string

  constructor({ context, env }: CliEnvNoteArgs) {
    super({ context })

    this.env = env
  }

  override toString(): string {
    return `(else ${this.env})`
  }
}

/** Arguments for {@link CliBaseUrlOption}. */
type CliBaseUrlOptionArgs = {
  context: GenerateContextType
  /** `<PREFIX>` of the environment variables. */
  envPrefix: string
}

/** `.option('--base-url <value>', "...")` on the program: where the requests go. */
export class CliBaseUrlOption extends TsSnippet {
  envPrefix: string

  constructor({ context, envPrefix }: CliBaseUrlOptionArgs) {
    super({ context })

    this.envPrefix = envPrefix
  }

  override toString(): string {
    const help = `The API's base URL (else ${this.envPrefix}_BASE_URL, else the document's first server)`

    return `.option('--base-url <value>', ${toStringLiteral(help)})`
  }
}
