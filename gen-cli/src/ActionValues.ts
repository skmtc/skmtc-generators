import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { capitalize } from '@skmtc/core/strings'
import { List } from '@skmtc/core/List'
import { ZodProjection } from '@skmtc/gen-zod'
import { handleKey, handlePropertyName, toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { toPlaceholder } from './base.ts'
import { CliWords } from './CliWords.ts'
import type { CommandInputs } from './CommandInputs.ts'
import type { ContextParameter, Scope } from './enrichments.ts'
import { ObjectEntry } from './ObjectEntry.ts'
import { LIB_VALUES } from './paths.ts'
import type { ProgramSettings } from './ProgramSettings.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Where a command line gives one value. */
type Source =
  /** A positional, by its place among the command's positionals. */
  | { from: 'positional'; index: number }
  /** An option, by its long name: `force-query`. */
  | { from: 'option'; cliName: string }
  /** A scope (spec R8a), by the constant of its {@link ScopeChoice}: the scope's own value (`accounts`), or its id. */
  | { from: 'scope'; name: string; part: 'value' | 'id' }

/** Arguments for {@link ValueSource}. */
type ValueSourceArgs = {
  context: GenerateContextType
  source: Source
}

/**
 * What a command line gave for one value: `this.processedArgs[0]` for a
 * positional, `options.forceQuery` for an option, `scope.value` or `scope.id`
 * for a scope.
 */
export class ValueSource extends TsSnippet {
  /** The object the value is on. */
  parent: string
  /** The value's place on it: the index of a positional, commander's attribute name of an option. */
  key: string | number

  constructor({ context, source }: ValueSourceArgs) {
    super({ context })

    const [parent, key] = match(source)
      .returnType<[string, string | number]>()
      .with({ from: 'positional' }, ({ index }) => ['this.processedArgs', index])
      .with({ from: 'option' }, ({ cliName }) => ['options', new CliWords({ text: cliName }).camel])
      .with({ from: 'scope' }, ({ name, part }) => [name, part])
      .exhaustive()

    this.parent = parent
    this.key = key
  }

  override toString(): string {
    return typeof this.key === 'number' ? `${this.parent}[${this.key}]` : handlePropertyName(this.key, this.parent)
  }
}

/** Arguments for {@link ContextValue}. */
type ContextValueArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  parameter: ContextParameter
}

/**
 * `contextValue({given: globals.account, env: 'CF_ACCOUNT_ID', option: 'account'})`:
 * a context parameter (spec R8), from its global option, then its
 * environment variable.
 */
export class ContextValue extends TsSnippet {
  /** Commander's attribute name of the global option. */
  attribute: string
  env: string
  option: string

  constructor({ context, destinationPath, parameter }: ContextValueArgs) {
    super({ context })

    this.attribute = new CliWords({ text: parameter.option }).camel
    this.env = parameter.env
    this.option = parameter.option

    this.register({ imports: { [LIB_VALUES]: ['contextValue'] }, destinationPath })
  }

  override toString(): string {
    return `contextValue({given: ${handlePropertyName(this.attribute, 'globals')}, env: ${
      toStringLiteral(this.env)
    }, option: ${toStringLiteral(this.option)}})`
  }
}

/** Arguments for {@link ScopeOption}. */
type ScopeOptionArgs = {
  context: GenerateContextType
  scope: Scope
  /** The context parameter that gives the scope's id. */
  parameter: ContextParameter
}

/** `{value: 'accounts', given: globals.account, env: 'CF_ACCOUNT_ID', option: 'account'}`: one scope a command can use. */
class ScopeOption extends TsSnippet {
  value: string
  /** Commander's attribute name of the global option. */
  attribute: string
  env: string
  option: string

  constructor({ context, scope, parameter }: ScopeOptionArgs) {
    super({ context })

    this.value = scope.value
    this.attribute = new CliWords({ text: parameter.option }).camel
    this.env = parameter.env
    this.option = parameter.option
  }

  override toString(): string {
    return `{value: ${toStringLiteral(this.value)}, given: ${handlePropertyName(this.attribute, 'globals')}, env: ${
      toStringLiteral(this.env)
    }, option: ${toStringLiteral(this.option)}}`
  }
}

/** Arguments for {@link ScopeChoice}. */
type ScopeChoiceArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The name of the constant: `scope`. */
  name: string
  scopes: Scope[]
  contextParameters: Record<string, ContextParameter>
}

/**
 * `const scope = chooseScope([...])`: the scope a command uses, and its id
 * (spec R8a). The first scope is the default.
 */
export class ScopeChoice extends TsSnippet {
  name: string
  options: List<ScopeOption>

  constructor({ context, destinationPath, name, scopes, contextParameters }: ScopeChoiceArgs) {
    super({ context })

    this.name = name
    // `ProgramSettings` checks that each scope names a context parameter.
    this.options = new List(scopes.map((scope) =>
      Maybe.fromUndefined(contextParameters[scope.context])
        .map((parameter) => new ScopeOption({ context, scope, parameter }))
    ))

    this.register({ imports: { [LIB_VALUES]: ['chooseScope'] }, destinationPath })
  }

  override toString(): string {
    return `const ${this.name} = chooseScope([${this.options}])`
  }
}

/** One parameter of a command: its name in the document, where its value comes from, and its name on the command line. */
type Given = {
  wire: string
  source: ValueSource | ContextValue
  /** `nothing` for a scope's own value, which no option gives. */
  name: Maybe<string>
}

/** Arguments for {@link CommandValues}. */
type CommandValuesArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  inputs: CommandInputs
  program: ProgramSettings
}

/**
 * Where a command gets the value of each parameter it sends: a positional,
 * an option, a context parameter (spec R8) or a scope (R8a).
 */
export class CommandValues {
  /** One for each scope parameter of the path. */
  scopes: ScopeChoice[]
  given: Given[]

  constructor({ context, destinationPath, inputs, program }: CommandValuesArgs) {
    const { contextParameters } = program
    const scoped = program.scopesOf(inputs.placeholders).map(([wire, { id, scopes }], index) => ({
      wire,
      id,
      scopes,
      name: index === 0 ? 'scope' : `scope${index + 1}`,
    }))

    this.scopes = scoped.map(({ name, scopes }) =>
      new ScopeChoice({ context, destinationPath, name, scopes, contextParameters })
    )

    const fromScopes = scoped.flatMap(({ wire, id, scopes, name }): Given[] => {
      // A scope's id is named by the option of its default scope.
      const option = Maybe.fromUndefined(contextParameters[scopes[0].context]).map(({ option }) => `--${option}`)

      return [
        { wire, source: new ValueSource({ context, source: { from: 'scope', name, part: 'value' } }), name: nothing },
        {
          wire: id,
          source: new ValueSource({ context, source: { from: 'scope', name, part: 'id' } }),
          name: option,
        },
      ]
    })
    const filled = new Set(fromScopes.map(({ wire }) => wire))

    // As cf, the program fills path parameters only: a query `zone_id` is the command's own `--zone-id`.
    const fromContext = inputs.sent
      .filter((field) => field.location === 'path' && !filled.has(field.wireName))
      .flatMap((field) =>
        Maybe.fromUndefined(contextParameters[field.wireName])
          .map((parameter): Given[] => [{
            wire: field.wireName,
            source: new ContextValue({ context, destinationPath, parameter }),
            name: new Present(`--${parameter.option}`),
          }])
          .valueOr([])
      )
    const fromPositionals = inputs.positionals.flatMap(({ field }, index): Given[] =>
      field.location === 'body' ? [] : [{
        wire: field.wireName,
        source: new ValueSource({ context, source: { from: 'positional', index } }),
        name: new Present(toPlaceholder(field.name.kebab)),
      }]
    )
    const fromOptions = inputs.options.flatMap(({ field, cliName }): Given[] =>
      field.location === 'body' ? [] : [{
        wire: field.wireName,
        source: new ValueSource({ context, source: { from: 'option', cliName } }),
        name: new Present(`--${cliName}`),
      }]
    )

    this.given = [...fromPositionals, ...fromOptions, ...fromContext, ...fromScopes]
  }
}

/** Arguments for {@link ArgsCheck}. */
type ArgsCheckArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The command's identifier: the schema's name is made from it. */
  identifier: string
  given: Given[]
}

/**
 * `const args = checkArgs({schema: D1ListCommandParams, values: {...}, names: {...}})`:
 * every parameter the command has a value for, checked with the gen-zod
 * schema of the operation's parameters (spec R36). The schema is gen-zod's:
 * it renders beside the command, and only its name lands in this tree.
 */
export class ArgsCheck extends TsSnippet {
  /** The gen-zod schema of the operation's path, query and header parameters. */
  schemaName: string
  /** `account_id: options.accountId`: each parameter with the value the command has for it. */
  values: List<ObjectEntry<ValueSource | ContextValue>>
  /** `account_id: '--account-id'`: the name of each value on the command line, for the message of a problem with it. */
  names: List<ObjectEntry<string>>

  constructor({ context, destinationPath, operation, identifier, given }: ArgsCheckArgs) {
    super({ context })

    this.schemaName = context.insert({
      projection: ZodProjection,
      schema: operation.toParametersObject(),
      name: `${capitalize(identifier)}Params`,
      destinationPath,
    }).toName()
    this.values = new List(
      given.map(({ wire, source }) => new ObjectEntry({ context, key: handleKey(wire), value: source })),
    )
    this.names = new List(
      given.map(({ wire, name }) =>
        name.map((text) => new ObjectEntry({ context, key: handleKey(wire), value: toStringLiteral(text) }))
      ),
    )

    this.register({ imports: { [LIB_VALUES]: ['checkArgs'] }, destinationPath })
  }

  override toString(): string {
    return `const args = checkArgs({schema: ${this.schemaName}, values: {${this.values}}, names: {${this.names}}})`
  }
}
