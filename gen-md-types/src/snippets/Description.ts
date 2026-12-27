import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type DescriptionArgs = {
  context: GenerateContextType
  /** The description's text, trimmed and not empty. */
  description: string
}

/** A description, as its own paragraph. */
export class Description extends SnippetBase {
  description: string

  constructor({ context, description }: DescriptionArgs) {
    super({ context })

    this.description = description
  }

  override toString(): string {
    return this.description
  }
}

type DescriptionClauseArgs = DescriptionArgs & {
  /** The number of bullets that the row is inside. */
  depth?: number
}

/**
 * A description at the end of a row, after an em dash: `— The pet's name`. Its
 * later lines are indented to the row's bullet. Without the indent, a second
 * paragraph ends the bullet, and the rows nested below it lose their parent.
 */
export class DescriptionClause extends SnippetBase {
  description: string
  depth: number

  constructor({ context, description, depth = 0 }: DescriptionClauseArgs) {
    super({ context })

    this.description = description
    this.depth = depth
  }

  override toString(): string {
    return `— ${this.description.replace(/\n(?=.)/g, `\n${'  '.repeat(this.depth)}`)}`
  }
}
