import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import invariant from 'tiny-invariant'
import type { ContextParameter, Scope } from './enrichments.ts'

/** One scope, with the option and the environment variable of its context parameter. */
type ScopeTarget = {
  /** The text that the scope sends in the path: `accounts`. */
  value: string
  /** The name of the global option: `account`. */
  option: string
  env: string
}

/** Arguments for {@link ScopeDefault}. */
type ScopeDefaultArgs = {
  context: GenerateContextType
  target: ScopeTarget
}

/** `Runs against accounts: --account, else CLOUDFLARE_ACCOUNT_ID.`: the scope a command uses when no other is given. */
class ScopeDefault extends TsSnippet {
  target: ScopeTarget

  constructor({ context, target }: ScopeDefaultArgs) {
    super({ context })

    this.target = target
  }

  override toString(): string {
    return `Runs against ${this.target.value}: --${this.target.option}, else ${this.target.env}.`
  }
}

/** Arguments for {@link ScopeAlternatives}. */
type ScopeAlternativesArgs = {
  context: GenerateContextType
  /** The scopes after the first. At least one. */
  targets: ScopeTarget[]
}

/**
 * `Give --zone to run against zones instead. CLOUDFLARE_ZONE_ID is not read.`:
 * the other scopes of a command. Each is used only when its option is on the
 * command line.
 */
class ScopeAlternatives extends TsSnippet {
  options: List<string>
  values: List<string>
  envs: List<string>
  /** Whether there is one other scope, for `is` or `are`. */
  single: boolean

  constructor({ context, targets }: ScopeAlternativesArgs) {
    super({ context })

    this.options = new List(targets.map(({ option }) => option), ' or --')
    this.values = new List(targets.map(({ value }) => value), ' or ')
    this.envs = new List(targets.map(({ env }) => env), ' and ')
    this.single = targets.length === 1
  }

  override toString(): string {
    return `Give --${this.options} to run against ${this.values} instead. ${this.envs} ${
      this.single ? 'is' : 'are'
    } not read.`
  }
}

/** Arguments for {@link CliScopeHelp}. */
type CliScopeHelpArgs = {
  context: GenerateContextType
  scopes: Scope[]
  contextParameters: Record<string, ContextParameter>
}

/**
 * `.addHelpText('after', "...")`: the help line of a command with a scope
 * parameter (spec R8a).
 *
 * `Runs against accounts: --account, else CLOUDFLARE_ACCOUNT_ID. Give --zone
 * to run against zones instead. CLOUDFLARE_ZONE_ID is not read.`
 */
export class CliScopeHelp extends TsSnippet {
  /** The sentence of the first scope, then that of the others when there are any. */
  sentences: List<ScopeDefault | Maybe<ScopeAlternatives>>

  constructor({ context, scopes, contextParameters }: CliScopeHelpArgs) {
    super({ context })

    const [first, ...others] = scopes.map(({ value, context: wire }): ScopeTarget => {
      const parameter = contextParameters[wire]

      invariant(parameter !== undefined, `no context parameter '${wire}'`)

      return { value, option: parameter.option, env: parameter.env }
    })

    invariant(first !== undefined, 'a scope parameter has no scopes')

    this.sentences = new List([
      new ScopeDefault({ context, target: first }),
      others.length > 0 ? new ScopeAlternatives({ context, targets: others }) : nothing,
    ], ' ')
  }

  override toString(): string {
    return `.addHelpText('after', ${toStringLiteral(this.sentences.toString())})`
  }
}
