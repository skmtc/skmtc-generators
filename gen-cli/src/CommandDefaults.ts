import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import invariant from 'tiny-invariant'
import { CliRequestBody } from './CliRequestBody.ts'
import type { CommandDocument } from './CommandDocument.ts'
import {
  type CommandEnrichment,
  NO_PARAMETER_OVERRIDE,
  NO_PROPERTY_OVERRIDE,
  type ParameterOverride,
  type PropertyOverride,
} from './enrichments.ts'
import { ParameterKeys, SchemaKeys } from './VendorExtensions.ts'

/** Arguments for the classes that write what the document says about one command as an enrichment. */
type CommandDefaultsArgs = {
  operation: OasOperation
  /** What the document says about the command: the `CommandDocument` of its variant. */
  document: CommandDocument
}

/** Whether an override or an enrichment sets a value. A key that it does not set is `nothing`, which JSON drops. */
const isSet = (settings: Record<string, Maybe<unknown>>): boolean =>
  Object.values(settings).some((value) => !value.isNothing())

/** The overrides that set a value, by name. `nothing` when there are none. */
const toOverrides = <Override extends Record<string, Maybe<unknown>>>(
  entries: [string, Override][],
): Maybe<Record<string, Override>> => {
  const set = entries.filter(([, override]) => isSet(override))

  return set.length > 0 ? Maybe.fromUndefined(Object.fromEntries(set)) : nothing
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
  problems: string[]

  constructor({ operation, document }: CommandDefaultsArgs) {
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

    this.overrides = toOverrides(read.map(({ name, override }) => [name, override]))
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
  problems: string[]

  constructor({ operation, document }: CommandDefaultsArgs) {
    const body = new CliRequestBody({ operation, overrides: {} })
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
    this.overrides = toOverrides(paths.map((path): [string, PropertyOverride] => [
      path,
      { ...(document.properties[path] ?? NO_PROPERTY_OVERRIDE), ...schemaKeys[path] },
    ]))
    this.problems = read.flatMap(({ problems }) => problems)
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
  problems: string[]

  constructor({ operation, document }: CommandDefaultsArgs) {
    const { group, name, hidden, availability, confirm, epilogue } = document

    // The enrichment's group is a dotted string, so a name with a dot in it cannot be written there.
    invariant(
      group.map((levels) => levels.every((level) => !level.includes('.'))).valueOr(true),
      `group name ${JSON.stringify(group)} has a dot in a name, so it cannot be a dotted group path`,
    )

    const parameters = new ParameterDefaults({ operation, document })
    const properties = new PropertyDefaults({ operation, document })
    const subject = {
      group: group.map((levels) => levels.join('.')),
      name,
      hidden,
      availability,
      confirm,
      epilogue,
      parameters: parameters.overrides,
      properties: properties.overrides,
    }

    this.subject = isSet(subject) ? Maybe.fromUndefined(subject) : nothing
    this.problems = [...document.problems, ...parameters.problems, ...properties.problems]
  }
}
