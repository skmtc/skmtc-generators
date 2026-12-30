import type { OasOperation } from '@skmtc/core/OasOperation'
import invariant from 'tiny-invariant'
import { CliRequestBody } from './CliRequestBody.ts'
import type { CommandDocument } from './CommandDocument.ts'
import type { CommandEnrichment, ParameterOverride, PropertyOverride } from './enrichments.ts'
import { ParameterKeys, SchemaKeys } from './VendorExtensions.ts'

/** Arguments for the classes that write what the document says about one command as an enrichment. */
type CommandDefaultsArgs = {
  operation: OasOperation
  /** What the document says about the command: the `CommandDocument` of its variant. */
  document: CommandDocument
}

/** Whether an override or an enrichment sets a value. A key that it does not set is `undefined`, which JSON drops. */
const isSet = (settings: object): boolean => Object.values(settings).some((value) => value !== undefined)

/**
 * The parameter overrides the document gives, by wire name: the
 * `x-forge-params` entry, then the name and `sensitive` that the keys of the
 * parameter and of its schema give.
 */
class ParameterDefaults {
  /** `undefined` when the document gives none. */
  overrides: Record<string, ParameterOverride> | undefined
  /** A sentence for each value of a key left out. */
  problems: string[]

  constructor({ operation, document }: CommandDefaultsArgs) {
    const read = operation.toParams(['path', 'query', 'header']).map((parameter) => {
      const keys = new ParameterKeys({ extensionFields: parameter.extensionFields })
      const schemaKeys = new SchemaKeys({ extensionFields: parameter.toSchema().resolve().extensionFields })
      const override: ParameterOverride = {
        ...document.parameters[parameter.name],
        name: keys.name,
        sensitive: schemaKeys.sensitive,
      }

      return { name: parameter.name, override, problems: [...keys.problems, ...schemaKeys.problems] }
    })
    const set = read.filter(({ override }) => isSet(override))

    this.overrides = set.length > 0 ? Object.fromEntries(set.map(({ name, override }) => [name, override])) : undefined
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
  /** `undefined` when the document gives none. */
  overrides: Record<string, PropertyOverride> | undefined
  /** A sentence for each value of a key left out. */
  problems: string[]

  constructor({ operation, document }: CommandDefaultsArgs) {
    const body = new CliRequestBody({ operation, overrides: {} })
    const containers = body.containers.map(({ wire, schema }) => {
      const { name, problems } = new SchemaKeys({ extensionFields: schema.extensionFields })
      const override: PropertyOverride = { name }

      return { wire, override, problems }
    })
    const fields = body.fields.map(({ wireName, schema }) => {
      const { name, sensitive, problems } = new SchemaKeys({ extensionFields: schema.extensionFields })
      const override: PropertyOverride = { name, sensitive }

      return { wire: wireName, override, problems }
    })
    const read = [...containers, ...fields]
    const schemaKeys = Object.fromEntries(read.map(({ wire, override }) => [wire, override]))
    const paths = [...new Set([...Object.keys(schemaKeys), ...Object.keys(document.properties)])]
    const set = paths
      .map((path): [string, PropertyOverride] => [path, { ...schemaKeys[path], ...document.properties[path] }])
      .filter(([, override]) => isSet(override))

    this.overrides = set.length > 0 ? Object.fromEntries(set) : undefined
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
  /** `undefined` when the document gives no setting. */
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
      group?.every((level) => !level.includes('.')) ?? true,
      `group name ${JSON.stringify(group)} has a dot in a name, so it cannot be a dotted group path`,
    )

    const parameters = new ParameterDefaults({ operation, document })
    const properties = new PropertyDefaults({ operation, document })
    const subject = {
      group: group?.join('.'),
      name,
      hidden,
      availability,
      confirm,
      epilogue,
      parameters: parameters.overrides,
      properties: properties.overrides,
    }

    this.subject = isSet(subject) ? subject : undefined
    this.problems = [...document.problems, ...parameters.problems, ...properties.problems]
  }
}
