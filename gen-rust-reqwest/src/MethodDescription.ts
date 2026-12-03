import type { OasOperation } from '@skmtc/core/OasOperation'
import { RsList } from '@skmtc/lang-rust/RsList'
import type { NamedParameter } from './OperationParameters.ts'

type MethodDescriptionArgs = {
  operation: OasOperation
  parameters: NamedParameter[]
}

/**
 * The comment of a method: the summary and the description of the
 * operation, the request that it sends, and what the document says about
 * its arguments.
 *
 * ```rust
 * /// List the pets.                          summary
 * ///
 * /// Each page has 20 pets.                  description
 * ///
 * /// Sends a `GET` request to `/pets`.       route
 * ///
 * /// Arguments:                              arguments
 * /// - `limit`: The most pets to return.
 * ```
 */
export class MethodDescription {
  summary: Paragraph
  description: Paragraph
  route: Route
  arguments: Arguments | NoArguments

  constructor({ operation, parameters }: MethodDescriptionArgs) {
    const described = parameters.filter(({ parameter }) => parameter.description !== undefined)

    this.summary = new Paragraph(operation.summary)
    this.description = new Paragraph(operation.description)
    this.route = new Route(operation)
    this.arguments = described.length === 0 ? new NoArguments() : new Arguments(described)
  }

  toString(): string {
    return `${this.summary}${this.description}${this.route}${this.arguments}`
  }
}

/**
 * A text of the document as a paragraph that another one follows: the
 * text and a blank line. A text that the document does not have renders
 * nothing.
 */
class Paragraph {
  text: string | undefined

  constructor(text: string | undefined) {
    this.text = text
  }

  toString(): string {
    return this.text === undefined ? '' : `${this.text}

`
  }
}

/** The request of an operation: its method in capitals and its path, as the document writes it. */
class Route {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `Sends a \`${this.method}\` request to \`${this.path}\`.`
  }
}

/**
 * The arguments of a method that the document describes, one on each
 * line, after a blank line.
 */
class Arguments {
  lines: RsList<Argument>

  constructor(parameters: NamedParameter[]) {
    this.lines = RsList.toLines(parameters.map((named) => new Argument(named)))
  }

  toString(): string {
    return `

Arguments:
${this.lines}`
  }
}

/** The document describes no argument of the method: the comment ends with the request. */
class NoArguments {
  toString(): string {
    return ''
  }
}

/**
 * One argument of a method, with the description of its parameter on one
 * line. Clippy warns about a second line of a list item that has no indent
 * (`doc_lazy_continuation`), so the lines of the description join with a
 * space.
 */
class Argument {
  name: string
  description: string | undefined

  constructor({ name, parameter }: NamedParameter) {
    this.name = name
    this.description = parameter.description?.trim().replaceAll(/\s*[\r\n]+\s*/g, ' ')
  }

  toString(): string {
    return `- \`${this.name}\`: ${this.description}`
  }
}
