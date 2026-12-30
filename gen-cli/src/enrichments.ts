import type { Enrichments } from '@skmtc/core/Enrichments'
import * as v from 'valibot'

/** The stage of the API a command is in (spec §4), as `x-forge-availability` writes it. */
export type Availability = 'alpha' | 'beta' | 'preview' | 'generally-available' | 'deprecated' | 'legacy'

export const availabilitySchema: v.GenericSchema<Availability> = v.picklist([
  'alpha',
  'beta',
  'preview',
  'generally-available',
  'deprecated',
  'legacy',
])

/** How an option's value is read from `@path` (spec §4, `fromFile`). */
export type FromFile = 'binary' | 'base64' | 'json'

/** A scalar an override can hold: a default, or one of its choices. */
export type Scalar = string | number | boolean

/** One parameter's overrides, by wire name (spec §4). The keys follow `x-forge-params`. */
export type ParameterOverride = {
  name?: string
  short?: string
  description?: string
  default?: Scalar | null
  hidden?: boolean
  required?: boolean
  choices?: Scalar[]
  array?: boolean
  positional?: boolean
  fromFile?: FromFile
  sensitive?: boolean
}

const scalarSchema: v.GenericSchema<Scalar> = v.union([v.string(), v.number(), v.boolean()])

const fromFileSchema: v.GenericSchema<FromFile> = v.picklist(['binary', 'base64', 'json'])

export const parameterOverrideSchema: v.GenericSchema<ParameterOverride> = v.object({
  name: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'The name of the option or the positional, in place of the name of the parameter. For example `zone` gives `--zone`.',
      ),
    ),
  ),
  short: v.optional(
    v.pipe(
      v.pipe(v.string(), v.length(1)),
      v.description('One letter for a short option, for example `z` gives `-z`. The default is no short option.'),
    ),
  ),
  description: v.optional(
    v.pipe(
      v.string(),
      v.description('The help text, in place of the description of the parameter in the API document.'),
    ),
  ),
  default: v.optional(
    v.pipe(
      v.nullable(scalarSchema),
      v.description(
        'The value that the command sends when the option is not given. A default of the API document is not sent. `null` means no default: none is sent, and help shows none.',
      ),
    ),
  ),
  hidden: v.optional(
    v.pipe(
      v.boolean(),
      v.description('With `true`, help does not list the option. It still works. The default is `false`.'),
    ),
  ),
  required: v.optional(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the command needs the value, also when the API document says it is optional.'),
    ),
  ),
  choices: v.optional(
    v.pipe(
      v.array(scalarSchema),
      v.description('The values that the option takes, in place of the `enum` of the schema.'),
    ),
  ),
  array: v.optional(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the option can be given more than one time, and the command sends a list.'),
    ),
  ),
  positional: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a positional argument. With `false`, it is an option. The default: the last path parameter is the one positional, and each other parameter is an option.',
      ),
    ),
  ),
  fromFile: v.optional(
    v.pipe(
      fromFileSchema,
      v.description(
        'The value is read from a file, given as `@path`: `binary` sends the bytes, `base64` sends them as base64 text, `json` sends the parsed JSON.',
      ),
    ),
  ),
  sensitive: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a secret: `--dry-run` and error output show `<redacted>` in its place. The default is `false`.',
      ),
    ),
  ),
})

/**
 * One body property's overrides, by the property's path (spec §4). An
 * `x-forge-params` entry that names a body property has the same keys.
 */
export type PropertyOverride = {
  name?: string
  short?: string
  description?: string
  default?: Scalar | null
  /** On an object that is flattened, each option inside it is hidden. */
  hidden?: boolean
  required?: boolean
  choices?: Scalar[]
  fromFile?: FromFile
  sensitive?: boolean
  /**
   * As cf, a top-level body property that is a string, a number or a list
   * of them can be a positional, after the parameters' (spec R17d).
   */
  positional?: boolean
  /**
   * `false`: the property, and everything inside it, has no option. Its
   * value goes in `--body` (spec R17e). A consumer sets it to match another
   * CLI, as the Cloudflare harness does for cf's reading of a `oneOf`.
   */
  option?: boolean
}

const propertyOverrideSchema: v.GenericSchema<PropertyOverride> = v.object({
  name: v.optional(
    v.pipe(v.string(), v.description('The name of the option, in place of the name of the body property.')),
  ),
  short: v.optional(
    v.pipe(
      v.pipe(v.string(), v.length(1)),
      v.description('One letter for a short option. The default is no short option.'),
    ),
  ),
  description: v.optional(
    v.pipe(
      v.string(),
      v.description('The help text, in place of the description of the property in the API document.'),
    ),
  ),
  default: v.optional(
    v.pipe(
      v.nullable(scalarSchema),
      v.description(
        'The value that the command sends when the option is not given. A default of the API document is not sent. `null` means no default: none is sent, and help shows none.',
      ),
    ),
  ),
  hidden: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, help does not list the option. On an object, each option inside it is hidden. The default is `false`.',
      ),
    ),
  ),
  required: v.optional(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the command needs the value, also when the API document says it is optional.'),
    ),
  ),
  choices: v.optional(
    v.pipe(
      v.array(scalarSchema),
      v.description('The values that the option takes, in place of the `enum` of the schema.'),
    ),
  ),
  fromFile: v.optional(
    v.pipe(
      fromFileSchema,
      v.description(
        'The value is read from a file, given as `@path`: `binary` sends the bytes, `base64` sends them as base64 text, `json` sends the parsed JSON.',
      ),
    ),
  ),
  sensitive: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a secret: `--dry-run` and error output show `<redacted>` in its place. The default is `false`.',
      ),
    ),
  ),
  positional: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, a top-level property that is a string, a number or a list of them is a positional argument, after those of the parameters.',
      ),
    ),
  ),
  option: v.optional(
    v.pipe(
      v.boolean(),
      v.description(
        'With `false`, the property and everything inside it has no option. Its value goes in `--body`. The default is `true`.',
      ),
    ),
  ),
})

/**
 * The subject-scope settings of one command, at `[path][method][variant]`
 * (spec §4). An operation is one command for each of its variants (spec R3a).
 */
export type CommandEnrichment = {
  /** Dotted group path, as `d1.time-travel`. */
  group?: string
  name?: string
  hidden?: boolean
  availability?: Availability
  confirm?: string
  epilogue?: string
  parameters?: Record<string, ParameterOverride>
  properties?: Record<string, PropertyOverride>
} | undefined

const commandEnrichmentSchema: v.GenericSchema<CommandEnrichment> = v.optional(
  v.object({
    group: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'The groups that the command is in, with a dot between them. `d1.time-travel` puts it under `d1 time-travel`. The default comes from the path of the operation.',
        ),
      ),
    ),
    name: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'The name of the command in its group, for example `restore`. The default comes from the method and the path of the operation.',
        ),
      ),
    ),
    hidden: v.optional(
      v.pipe(
        v.boolean(),
        v.description('With `true`, help does not list the command. It still works. The default is `false`.'),
      ),
    ),
    availability: v.optional(
      v.pipe(
        availabilitySchema,
        v.description(
          'The stage of the command. Help shows each stage but `generally-available` as a tag, for example `[beta]`.',
        ),
      ),
    ),
    confirm: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'The command asks this question before it sends the request, and `-f, --force` skips it. An empty text asks a standard question. The default: only a DELETE asks.',
        ),
      ),
    ),
    epilogue: v.optional(v.pipe(v.string(), v.description('A text that help shows after the options of the command.'))),
    parameters: v.optional(
      v.pipe(
        v.record(v.string(), parameterOverrideSchema),
        v.description('The settings of each parameter, by the name of the parameter in the API document.'),
      ),
    ),
    properties: v.optional(
      v.pipe(
        v.record(v.string(), propertyOverrideSchema),
        v.description(
          'The settings of each body property, by its path in the body, with a dot between names: `from.count`.',
        ),
      ),
    ),
  }),
)

/** A group's help text (spec §4, `groups`). */
export type GroupHelp = {
  description: string
  epilogue?: string
}

/** A parameter that every command fills from one global option, then one environment variable (spec R8). */
export type ContextParameter = {
  option: string
  short?: string
  env: string
  description?: string
}

/** One scope of a {@link ScopeParameter}: the value it sends, and the context parameter that gives the id. */
export type Scope = {
  value: string
  /** The wire name of a context parameter. */
  context: string
}

/**
 * A pair of path parameters that context parameters fill (spec R8a), as cf
 * fills `{account_or_zone}/{account_or_zone_id}`: one takes the name of a
 * scope, the other the value of that scope's context parameter.
 */
export type ScopeParameter = {
  /** The wire name of the path parameter that takes the context value. */
  id: string
  /**
   * In order. The first is the default. Another is used only when its
   * context option is on the command line: its environment variable is not
   * read.
   */
  scopes: Scope[]
}

/**
 * The generator-scope settings, at `skmtc.config.json` `[id]._generator`
 * (spec §4). The settings for credentials (`envPrefix`, `auth`, `security`,
 * spec R27 and R28) are `@skmtc/gen-sdk`'s: the SDK sends them.
 */
export type GeneratorEnrichment = {
  bin?: string
  /** The program's help text, in place of the document's `info.description` (spec R25). */
  description?: string
  /** By wire name. */
  contextParameters?: Record<string, ContextParameter>
  /** By the wire name of the path parameter that takes the scope's value. */
  scopeParameters?: Record<string, ScopeParameter>
  /** By dotted group path. */
  groups?: Record<string, GroupHelp>
} | undefined

export const generatorEnrichmentSchema: v.GenericSchema<GeneratorEnrichment> = v.optional(
  v.object({
    bin: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'The name of the program on the command line, for example `cf`. The default comes from the title of the API document.',
        ),
      ),
    ),
    description: v.optional(
      v.pipe(
        v.string(),
        v.description('The help text of the program, in place of `info.description` of the API document.'),
      ),
    ),
    contextParameters: v.optional(v.pipe(
      v.record(
        v.string(),
        v.object({
          option: v.pipe(
            v.string(),
            v.description('The name of the global option, for example `account` gives `--account`.'),
          ),
          short: v.optional(v.pipe(v.pipe(v.string(), v.length(1)), v.description('One letter for a short option.'))),
          env: v.pipe(
            v.string(),
            v.description('The environment variable that gives the value when the option is not on the command line.'),
          ),
          description: v.optional(v.pipe(v.string(), v.description('The help text of the global option.'))),
        }),
      ),
      v.description(
        'Parameters that each command fills from one global option, and then from one environment variable. The key is the name of the parameter in the API document, for example `account_id`. A command has no option of its own for such a parameter.',
      ),
    )),
    scopeParameters: v.optional(v.pipe(
      v.record(
        v.string(),
        v.object({
          id: v.pipe(
            v.string(),
            v.description('The name of the path parameter that takes the value of the context parameter.'),
          ),
          scopes: v.pipe(
            v.array(
              v.object({
                value: v.pipe(
                  v.string(),
                  v.description('The text that the scope sends in the path, for example `accounts`.'),
                ),
                context: v.pipe(
                  v.string(),
                  v.description(
                    'The context parameter that gives the id of this scope, by its name in the API document.',
                  ),
                ),
              }),
            ),
            v.minLength(1),
            v.description(
              'The scopes, in order. The first is the default. Another is used only when its global option is on the command line.',
            ),
          ),
        }),
      ),
      v.description(
        'A pair of path parameters that context parameters fill, such as `{account_or_zone}/{account_or_zone_id}`. The key is the name of the path parameter that takes the name of the scope.',
      ),
    )),
    groups: v.optional(v.pipe(
      v.record(
        v.string(),
        v.object({
          description: v.pipe(v.string(), v.description('The help text of the group.')),
          epilogue: v.optional(
            v.pipe(v.string(), v.description('A text that help shows after the commands of the group.')),
          ),
        }),
      ),
      v.description('The help text of each group, by its groups with a dot between them: `d1.time-travel`.'),
    )),
  }),
)

export type EnrichmentSchema = Enrichments<CommandEnrichment, GeneratorEnrichment>

const enrichmentSchema: v.GenericSchema<EnrichmentSchema> = v.object({
  subject: commandEnrichmentSchema,
  generator: generatorEnrichmentSchema,
  stack: v.undefined(),
})

export const toEnrichmentSchema = (): v.GenericSchema<EnrichmentSchema> => enrichmentSchema
