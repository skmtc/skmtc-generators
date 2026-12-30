import type { CommandDocument } from './CommandDocument.ts'
import type { Availability, CommandEnrichment, ParameterOverride, PropertyOverride } from './enrichments.ts'

/** Arguments for {@link mergeOverrides}. */
type MergeOverridesArgs<Override> = {
  lower: Record<string, Override> | undefined
  upper: Record<string, Override> | undefined
}

/** The overrides of two sources, by name, merged key by key: `upper` wins. A source can have none. */
const mergeOverrides = <Override extends object>(
  { lower = {}, upper = {} }: MergeOverridesArgs<Override>,
): Record<string, Override> => {
  const names = new Set([...Object.keys(lower), ...Object.keys(upper)])

  return Object.fromEntries([...names].map((name) => [name, { ...lower[name], ...upper[name] }]))
}

/**
 * The two sources of one command's settings (spec R0): those of its variant.
 */
export type CommandSources = {
  /** What `skmtc.config.json` sets for the command: the subject enrichment of its variant. */
  enrichment: CommandEnrichment
  /** What the document says about the command. `undefined` for a variant that the document does not have. */
  document: CommandDocument | undefined
}

/**
 * How one command behaves. Where it sits, its groups and its name, is its
 * `CommandPlace`.
 *
 * Spec R0: what `skmtc.config.json` sets wins over what the document says,
 * setting by setting, and the overrides merge key by key.
 *
 * The command builds it from the sources of its variant.
 */
export class CommandSettings {
  hidden: boolean
  availability: Availability | undefined
  /** The confirmation sentence. `''` still needs confirmation (spec R21). */
  confirm: string | undefined
  epilogue: string | undefined
  /** By wire name. */
  parameters: Record<string, ParameterOverride>
  /**
   * By property path. The rest of what the document says about a property,
   * its name and `sensitive`, sits on the property's schema, where
   * `CliPropertyField` reads it.
   */
  properties: Record<string, PropertyOverride>
  /** A sentence for each value of the document's keys left out: the command logs it as a warning. */
  problems: string[]

  constructor({ enrichment = {}, document }: CommandSources) {
    this.hidden = enrichment.hidden ?? document?.hidden ?? false
    this.availability = enrichment.availability ?? document?.availability
    this.confirm = enrichment.confirm ?? document?.confirm
    this.epilogue = enrichment.epilogue ?? document?.epilogue
    this.parameters = mergeOverrides({ lower: document?.parameters, upper: enrichment.parameters })
    this.properties = mergeOverrides({ lower: document?.properties, upper: enrichment.properties })
    this.problems = document?.problems ?? []
  }
}
