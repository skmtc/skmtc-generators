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
 * /// List the pets.
 * ///
 * /// Sends a `GET` request to `/pets`.
 * ///
 * /// Arguments:
 * /// - `limit`: The most pets to return.
 * ```
 */
export class MethodDescription {
  paragraphs: RsList

  constructor({ operation, parameters }: MethodDescriptionArgs) {
    const described = parameters.filter(({ parameter }) => parameter.description !== undefined)

    this.paragraphs = RsList.toParagraphs([
      operation.summary,
      operation.description,
      new Route(operation),
      described.length === 0 ? undefined : new Arguments(described),
    ])
  }

  toString(): string {
    return `${this.paragraphs}`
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

/** The arguments of a method that the document describes, one on each line. */
class Arguments {
  lines: RsList<Argument>

  constructor(parameters: NamedParameter[]) {
    this.lines = RsList.toLines(parameters.map((named) => new Argument(named)))
  }

  toString(): string {
    return `Arguments:
${this.lines}`
  }
}

/** One argument of a method, with the description of its parameter. */
class Argument {
  name: string
  description: string | undefined

  constructor({ name, parameter }: NamedParameter) {
    this.name = name
    this.description = parameter.description
  }

  toString(): string {
    return `- \`${this.name}\`: ${this.description}`
  }
}
