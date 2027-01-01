import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import invariant from 'tiny-invariant'
import type { ExtensionProblem } from './CheckedExtensions.ts'
import { CliRequestBody } from './CliRequestBody.ts'
import type { CommandDocument } from './CommandDocument.ts'
import {
  type CommandEnrichment,
  isSet,
  NO_PARAMETER_OVERRIDE,
  NO_PROPERTY_OVERRIDE,
  type ParameterOverride,
  type PropertyOverride,
  toNamedOverrides,
  toSetOverrides,
} from './enrichments.ts'
import type { CliField } from './CliField.ts'
import { CommandFields } from './CommandFields.ts'
import { CommandPlace } from './CommandPlace.ts'
import { CLI_ROOT } from './paths.ts'
import { ProgramSettings } from './ProgramSettings.ts'
import { toDottedName } from './base.ts'
import { ParameterKeys, SchemaKeys } from './VendorExtensions.ts'

/** Arguments for the classes that write what the document says about one command as an enrichment. */
type DocumentDefaultsArgs = {
  context: GenerateContextType
  /** The command file. The options of the body are producers, and a producer names the file of its imports. */
  destinationPath: WorkspacePath
  operation: OasOperation
  /** What the document says about the command: the `CommandDocument` of its variant. */
  document: CommandDocument
}

/** Arguments for {@link CommandDefaults}. */
type CommandDefaultsArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** What the document says about the command: the `CommandDocument` of its variant. */
  document: CommandDocument
}

/**
 * The parameter overrides the document gives, by wire name: the
 * `x-forge-params` entry, then the name and `sensitive` that the keys of the
 * parameter and of its schema give.
 */
class ParameterDefaults {
  /** `nothing` when the document gives none. */
  overrides: Maybe<Record<string, ParameterOverride>>
  /** A sentence for each value of a key left out. */
  problems: ExtensionProblem[]

  constructor({ operation, document }: DocumentDefaultsArgs) {
    const read = operation.toParams(['path', 'query', 'header']).map((parameter) => {
      const keys = new ParameterKeys({ extensionFields: parameter.extensionFields })
      const schemaKeys = new SchemaKeys({ extensionFields: parameter.toSchema().resolve().extensionFields })
      const override: ParameterOverride = {
        ...(document.parameters[parameter.name] ?? NO_PARAMETER_OVERRIDE),
        name: keys.name,
        sensitive: schemaKeys.sensitive,
      }

      return { name: parameter.name, override, problems: [...keys.problems, ...schemaKeys.problems] }
    })

    this.overrides = toSetOverrides(read.map(({ name, override }) => [name, override]))
    this.problems = read.flatMap(({ problems }) => problems)
  }
}

/**
 * The body property overrides the document gives, by property path. For each
 * field option (spec R17, R18): the name and `sensitive` that the keys of the
 * property's schema give. For each object or union that is flattened: the
 * name, which starts the names of the options inside it. Then the
 * `x-forge-params` entries that name a body property (spec R17d).
 */
class PropertyDefaults {
  /** `nothing` when the document gives none. */
  overrides: Maybe<Record<string, PropertyOverride>>
  /** A sentence for each value of a key left out. */
  problems: ExtensionProblem[]

  constructor({ context, destinationPath, operation, document }: DocumentDefaultsArgs) {
    const body = new CliRequestBody({ context, destinationPath, operation, overrides: {} })
    const containers = body.containers.map(({ wire, schema }) => {
      const { name, problems } = new SchemaKeys({ extensionFields: schema.extensionFields })

      return { wire, keys: { name, sensitive: nothing }, problems }
    })
    const fields = body.fields.map(({ wireName, schema }) => {
      const { name, sensitive, problems } = new SchemaKeys({ extensionFields: schema.extensionFields })

      return { wire: wireName, keys: { name, sensitive }, problems }
    })
    const read = [...containers, ...fields]
    const schemaKeys = Object.fromEntries(read.map(({ wire, keys }) => [wire, keys]))
    const paths = [...new Set([...Object.keys(schemaKeys), ...Object.keys(document.properties)])]

    // An `x-forge-params` entry has no name and no `sensitive`: the schema's keys give the two.
    this.overrides = toSetOverrides(paths.map((path): [string, PropertyOverride] => [
      path,
      { ...(document.properties[path] ?? NO_PROPERTY_OVERRIDE), ...schemaKeys[path] },
    ]))
    this.problems = read.flatMap(({ problems }) => problems)
  }
}

/** An option with the name that the defaults give it. */
type OptionName = {
  field: CliField
  /** The field's `name` setting. */
  name: string
}

/** The names of a command's options, as far as they are settled. */
type SettledNames = {
  /** The names that no later option can have. */
  taken: readonly string[]
  /** The options whose own name was taken. */
  renamed: OptionName[]
}

/** Arguments for {@link ClashNames}. */
type ClashNamesArgs = {
  /** The fields of the command, with what the document says about them. */
  fields: CommandFields
}

/**
 * The name of each option whose own name is taken (spec R15): it gets its
 * location as a suffix, `--force-query`, `--accept-header`. The options are
 * read in their order on the command, so a header that has the name of a
 * query option gets `-header`. A name that the document gives is not
 * changed: when it is taken, the run fails and names it.
 */
class ClashNames {
  /** The `name` setting of each such parameter, by its name in the document. */
  parameters: Record<string, string>
  /** The `name` setting of each such body property, by its path in the body. */
  properties: Record<string, string>

  constructor({ fields }: ClashNamesArgs) {
    const { renamed } = fields.options.reduce<SettledNames>(({ taken, renamed }, field) => {
      const proposed = field.name.kebab

      if (field.named || !taken.includes(proposed)) {
        return { taken: [...taken, proposed], renamed }
      }

      // The setting of a nested property names the property alone: the words of its object come before it.
      const own = field.group.map((group) => proposed.slice(group.length + 1)).valueOr(proposed)

      return {
        taken: [...taken, `${proposed}-${field.location}`],
        renamed: [...renamed, { field, name: `${own}-${field.location}` }],
      }
    }, { taken: fields.reserved, renamed: [] })
    const entries = renamed.map(({ field, name }): [CliField, [string, string]] => [field, [field.wireName, name]])

    this.parameters = Object.fromEntries(
      entries.filter(([field]) => field.location !== 'body').map(([, entry]) => entry),
    )
    this.properties = Object.fromEntries(
      entries.filter(([field]) => field.location === 'body').map(([, entry]) => entry),
    )
  }
}

/**
 * What the document says about one command, as its subject enrichment: the
 * enrichment defaults that `skmtc describe` reports (spec §4.1). The host
 * writes them into `skmtc.config.json`, and a run reads them there: it reads
 * no key of the document's operations itself. There is no skip: which
 * operations to generate is the consumer's choice.
 */
export class CommandDefaults {
  /** `nothing` when the document gives no setting. */
  subject: CommandEnrichment
  /**
   * A sentence for each value of the document's keys left out. The document
   * is external data, so such a value is a warning and not an error.
   */
  problems: ExtensionProblem[]

  constructor({ context, operation, document }: CommandDefaultsArgs) {
    const { group, name, hidden, availability, confirm, epilogue } = document

    // The enrichment's group is a dotted string, so a name with a dot in it cannot be written there.
    invariant(
      group.map((levels) => levels.every((level) => !level.includes('.'))).valueOr(true),
      `group name ${JSON.stringify(group)} has a dot in a name, so it cannot be a dotted group path`,
    )

    const named = {
      // `workflows.instances`, as the enrichment writes groups.
      group: group.map(([top = '', ...inside]) => inside.reduce((parent, name) => toDottedName({ parent, name }), top)),
      name,
      hidden,
      availability,
      confirm,
      epilogue,
    }
    const place = new CommandPlace({
      operation,
      enrichment: Maybe.fromUndefined({ ...named, parameters: nothing, properties: nothing }),
    })
    // The options of the body are producers, and a producer names the file of its imports: the
    // command's, as the group and the name of the document give it. The defaults write no file.
    const destinationPath = normalizeWorkspacePath(`${CLI_ROOT}/${place.path}.ts`)
    const parameters = new ParameterDefaults({ context, destinationPath, operation, document })
    const properties = new PropertyDefaults({ context, destinationPath, operation, document })
    const described = { ...named, parameters: parameters.overrides, properties: properties.overrides }
    // The fields of the command as a run with these settings has them, so each name that is taken shows here.
    const clashes = new ClashNames({
      fields: new CommandFields({
        operation,
        parameters: parameters.overrides.valueOr({}),
        program: new ProgramSettings({ context }),
        requestBody: new CliRequestBody({
          context,
          destinationPath,
          operation,
          overrides: properties.overrides.valueOr({}),
        }),
        cliName: place.name.kebab,
      }),
    })
    const subject = {
      ...described,
      parameters: toNamedOverrides({
        overrides: parameters.overrides,
        names: clashes.parameters,
        none: NO_PARAMETER_OVERRIDE,
      }),
      properties: toNamedOverrides({
        overrides: properties.overrides,
        names: clashes.properties,
        none: NO_PROPERTY_OVERRIDE,
      }),
    }

    this.subject = isSet(subject) ? Maybe.fromUndefined(subject) : nothing
    this.problems = [...document.problems, ...parameters.problems, ...properties.problems]
  }
}
