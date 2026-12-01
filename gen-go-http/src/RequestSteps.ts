import type { GenerateContextType, OasOperation, Stringable } from '@skmtc/core'
import {
  GoIf,
  GoList,
  GoPathFormat,
  GoSnippet,
  toStringLiteral,
} from '@skmtc/lang-go'
import type { NamedParameter } from './OperationParameters.ts'

/**
 * The statement that follows each call that can fail: it returns the
 * error, with a `nil` for each result before it.
 *
 * ```go
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 */
export class ErrorCheck {
  check: GoIf

  /** `results` are the values before the error: `['nil', 'nil']`, or `['nil', 'resp']`. */
  constructor(results: string[]) {
    this.check = new GoIf({
      condition: 'err != nil',
      statements: [new ReturnStatement([...results, 'err'])],
    })
  }

  toString(): string {
    return `${this.check}`
  }
}

/** A `return` with its values: `return result, resp, nil`. */
export class ReturnStatement {
  values: GoList

  constructor(values: Stringable[]) {
    this.values = GoList.toArguments(values)
  }

  toString(): string {
    return `return ${this.values}`
  }
}

type PathExpressionArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  parameters: NamedParameter[]
}

/**
 * The path of a request, below the base URL of the client: `"pets"`, or
 * with path parameters
 * `fmt.Sprintf("pets/%v", url.PathEscape(fmt.Sprint(petID)))`.
 *
 * Each path parameter is escaped, so a value with a `/` or a `?` stays
 * one part of the path.
 */
export class PathExpression extends GoSnippet {
  path: PathLiteral | PathFormat

  constructor({ context, destinationPath, operation, parameters }: PathExpressionArgs) {
    super({ context })

    const format = new GoPathFormat(operation.path)

    this.path = format.placeholders.length === 0
      ? new PathLiteral(operation.path)
      : new PathFormat({ context, destinationPath, format, parameters })
  }

  override toString(): string {
    return `${this.path}`
  }
}

/** A path with no parameters, with no leading slash: `"pets"`. */
class PathLiteral {
  path: string

  constructor(path: string) {
    this.path = path
  }

  toString(): string {
    return toStringLiteral(this.path.replace(/^\/+/, ''))
  }
}

type PathFormatArgs = {
  context: GenerateContextType
  destinationPath: string
  format: GoPathFormat
  parameters: NamedParameter[]
}

/** A path with parameters: `fmt.Sprintf("pets/%v", url.PathEscape(fmt.Sprint(petID)))`. */
class PathFormat extends GoSnippet {
  format: GoPathFormat
  values: GoList<PathValue>

  constructor({ context, destinationPath, format, parameters }: PathFormatArgs) {
    super({ context })

    // The name on the wire is in the path, and the Go name is the argument.
    const names = new Map(parameters.map(({ parameter, name }) => [parameter.name, name]))

    this.format = format

    this.values = GoList.toArguments(
      format.placeholders.map((placeholder) => new PathValue(names.get(placeholder) ?? '""')),
    )

    this.register({ imports: ['fmt', 'net/url'], destinationPath })
  }

  override toString(): string {
    return `fmt.Sprintf(${this.format}, ${this.values})`
  }
}

/** One path parameter, as text that is safe in a path. */
class PathValue {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `url.PathEscape(fmt.Sprint(${this.name}))`
  }
}

type RequestURLArgs = {
  path: PathExpression
  hasOptions: boolean
  failure: ErrorCheck
}

/**
 * The first step of a method: the path of the request in `u`, with the
 * query when the method has options.
 *
 * ```go
 * u := "pets"
 * ```
 *
 * ```go
 * u, err := addOptions("pets", opts)
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 */
export class RequestURL {
  path: PathExpression
  hasOptions: boolean
  failure: ErrorCheck

  constructor({ path, hasOptions, failure }: RequestURLArgs) {
    this.path = path
    this.hasOptions = hasOptions
    this.failure = failure
  }

  toString(): string {
    return this.hasOptions
      ? `u, err := addOptions(${this.path}, opts)
${this.failure}`
      : `u := ${this.path}`
  }
}

type NewRequestArgs = {
  operation: OasOperation
  hasBody: boolean
  failure: ErrorCheck
}

/**
 * The second step of a method: the request, from the hand-written
 * `NewRequest` of the client.
 *
 * ```go
 * req, err := s.client.NewRequest(ctx, "POST", u, body)
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 */
export class NewRequest {
  method: string
  body: string
  failure: ErrorCheck

  constructor({ operation, hasBody, failure }: NewRequestArgs) {
    this.method = toStringLiteral(operation.method.toUpperCase())
    this.body = hasBody ? 'body' : 'nil'
    this.failure = failure
  }

  toString(): string {
    return `req, err := s.client.NewRequest(ctx, ${this.method}, u, ${this.body})
${this.failure}`
  }
}

/**
 * The headers of a request, from the options of the method. `opts` can be
 * `nil`, and a field that is `nil` sets no header.
 *
 * ```go
 * if opts != nil {
 * 	setHeader(req, "X-Request-Id", opts.XRequestID)
 * }
 * ```
 */
export class RequestHeaders {
  block: GoIf

  constructor(parameters: NamedParameter[]) {
    this.block = new GoIf({
      condition: 'opts != nil',
      statements: parameters.map((named) => new HeaderStatement(named)),
    })
  }

  toString(): string {
    return `${this.block}`
  }
}

/** One header: `setHeader(req, "X-Request-Id", opts.XRequestID)`. */
class HeaderStatement {
  header: string
  field: string

  constructor({ parameter, name }: NamedParameter) {
    this.header = toStringLiteral(parameter.name)
    this.field = name
  }

  toString(): string {
    return `setHeader(req, ${this.header}, opts.${this.field})`
  }
}
