import { List } from '@skmtc/core/List'
import { Maybe, Present, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Availability } from './enrichments.ts'

/** The label of each stage in help. A command that is generally available has none. */
const STAGE_LABELS: Readonly<Partial<Record<Availability, string>>> = {
  alpha: '[alpha]',
  beta: '[beta]',
  preview: '[preview]',
  deprecated: '[deprecated]',
  legacy: '[legacy]',
}

/** Arguments for {@link CommandAbout}. */
type CommandAboutArgs = {
  operation: OasOperation
  /** The `availability` setting. */
  availability: Maybe<Availability>
}

/**
 * The texts that commander shows for one command. A text is `nothing` when
 * the command has none.
 */
export class CommandAbout {
  /**
   * The availability label, then the operation's summary, else the first
   * line of its description. `nothing` when it is equal to the description:
   * commander then lists the description.
   */
  summary: Maybe<string>
  /** The operation's description, else its summary. */
  description: Maybe<string>
  /** What the parent's help lists for the command. `''` when the command has no text. */
  listed: string
  /** The operation's summary, else the first line of its description, with no label. `''` when it has neither. */
  title: string

  constructor({ operation, availability }: CommandAboutArgs) {
    const { summary, description } = operation
    const label = availability
      .map((value) => Maybe.fromUndefined(STAGE_LABELS[value]))
      .or(operation.deprecated ? Maybe.fromUndefined(STAGE_LABELS.deprecated) : nothing)
    const firstLine = description.map((text) => text.split('\n')[0])
    const line = summary.or(firstLine)

    this.title = line.valueOr('')
    this.description = description.or(summary)
    // The label and the line, with a space between the two that are present.
    this.listed = `${new List([label, line], ' ')}`
    this.summary = this.listed === `${this.description}` ? nothing : new Present(this.listed)
  }
}
