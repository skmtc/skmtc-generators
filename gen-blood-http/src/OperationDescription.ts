import type { OasOperation } from '@skmtc/core/OasOperation'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { CONTENT_TYPE_PARAMETER } from './base.ts'
import type { Stringable } from '@skmtc/core/Stringable'
import type { ContentTypeArgument } from './OperationBody.ts'
import type { NamedParameter } from './OperationParameters.ts'

type OperationDescriptionArgs = {
  operation: OasOperation
  parameters: NamedParameter[]
  contentType: Maybe<ContentTypeArgument>
}

/**
 * The comment of a function: the summary and the description of the
 * operation, the request that it sends, and what the document says about
 * its arguments.
 *
 * ```blood
 * /// List the cakes.                         summary
 * ///
 * /// Each page has 20 cakes.                 description
 * ///
 * /// Sends a `GET` request to `/cakes`.      method and path
 * ///
 * /// - `limit`: The most cakes to return.    arguments
 * ```
 */
export class OperationDescription {
  paragraphs: List

  constructor({ operation, parameters, contentType }: OperationDescriptionArgs) {
    this.paragraphs = new List<Stringable>([
      operation.summary,
      operation.description,
      new RequestDescription(operation),
      new List([
        ...parameters.map(({ name, parameter }) =>
          parameter.description.map((text) => new ArgumentDescription({ name, text }))
        ),
        ...contentType.map(({ mediaTypes }) => mediaTypes).valueOr([]).map((mediaType) =>
          new ArgumentDescription({ name: CONTENT_TYPE_PARAMETER, text: mediaType })
        ),
      ], '\n'),
    ], '\n\n')
  }

  toString(): string {
    return `${this.paragraphs}`
  }
}

/** The request of an operation: its method in capitals and its path, as the document writes it. */
class RequestDescription {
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

type ArgumentDescriptionArgs = {
  name: string
  text: string
}

/** What the document says about one argument, on one line. */
class ArgumentDescription {
  name: string
  text: string

  constructor({ name, text }: ArgumentDescriptionArgs) {
    this.name = name
    this.text = text.trim().replaceAll(/\s*[\r\n]+\s*/g, ' ')
  }

  toString(): string {
    return `- \`${this.name}\`: ${this.text}`
  }
}
