import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { List } from '@skmtc/core/List'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Stringable } from '@skmtc/core/Stringable'
import { GoIf, GoPathFormat, toStringLiteral } from '@skmtc/lang-go'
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
  values: List

  constructor(values: Stringable[]) {
    this.values = new List(values)
  }

  toString(): string {
    return `return ${this.values}`
  }
}

type RequestPathArgs = {
  operation: OasOperation
  parameters: NamedParameter[]
  failure: ErrorCheck
}

/**
 * The first step of a method: the path of the request in `u`, below the
 * base URL of the client.
 *
 * A path with no parameters is a string. A path with parameters goes
 * through the hand-written `expandPath`, which escapes each value and
 * refuses one that a server could read as another path.
 */
export class RequestPath {
  path: PathLiteral | PathExpansion
  /** Whether the step declares `err`, which the next step then assigns to. */
  declaresError: boolean

  constructor({ operation, parameters, failure }: RequestPathArgs) {
    const format = new GoPathFormat(operation.path)

    this.declaresError = format.placeholders.length > 0

    this.path = this.declaresError
      ? new PathExpansion({ format, parameters, failure })
      : new PathLiteral(operation.path)
  }

  toString(): string {
    return `${this.path}`
  }
}

/** A path with no parameters, with no leading slash: `u := "pets"`. */
class PathLiteral {
  path: string

  constructor(path: string) {
    this.path = toStringLiteral(path.replace(/^\/+/, ''))
  }

  toString(): string {
    return `u := ${this.path}`
  }
}

type PathExpansionArgs = {
  format: GoPathFormat
  parameters: NamedParameter[]
  failure: ErrorCheck
}

/**
 * A path with parameters:
 *
 * ```go
 * u, err := expandPath("pets/%v", petID)
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 */
class PathExpansion {
  arguments: List
  failure: ErrorCheck

  constructor({ format, parameters, failure }: PathExpansionArgs) {
    // The name on the wire is in the path, and the Go name is the argument.
    const names = new Map(parameters.map(({ parameter, name }) => [parameter.name, name]))

    this.arguments = new List<Stringable>([
      format,
      ...format.placeholders.map((placeholder) => Maybe.fromUndefined(names.get(placeholder))),
    ])

    this.failure = failure
  }

  toString(): string {
    return `u, err := expandPath(${this.arguments})
${this.failure}`
  }
}

type RequestQueryArgs = {
  /** Whether an earlier step declared `err`. */
  hasError: boolean
  failure: ErrorCheck
}

/**
 * The query of a request, from the options of the method. The
 * hand-written `addOptions` adds each field that is not absent.
 *
 * ```go
 * u, err := addOptions(u, opts)
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 *
 * Go declares a name once: after a step that declared `err`, the
 * statement assigns with `=`.
 */
export class RequestQuery {
  hasError: boolean
  failure: ErrorCheck

  constructor({ hasError, failure }: RequestQueryArgs) {
    this.hasError = hasError
    this.failure = failure
  }

  toString(): string {
    return `u, err ${this.hasError ? '=' : ':='} addOptions(u, opts)
${this.failure}`
  }
}

type NewRequestArgs = {
  operation: OasOperation
  body: Maybe<RequestBody>
  failure: ErrorCheck
}

/**
 * The request, from the hand-written `NewRequest` of the client.
 *
 * ```go
 * req, err := s.client.NewRequest(ctx, "POST", u, body)
 * if err != nil {
 * 	return nil, nil, err
 * }
 * ```
 */
export class NewRequest {
  arguments: List
  failure: ErrorCheck

  constructor({ operation, body, failure }: NewRequestArgs) {
    this.arguments = new List<Stringable>([
      'ctx',
      toStringLiteral(operation.method.toUpperCase()),
      'u',
      body.map(({ value }) => value).valueOr('nil'),
      body.map(({ contentType }) => contentType),
    ])

    this.failure = failure
  }

  toString(): string {
    return `req, err := s.client.NewRequest(${this.arguments})
${this.failure}`
  }
}

type RequestBodyArgs = {
  required: boolean
  contentType: string
}

/**
 * The body of a request, as the arguments of `NewRequest`.
 *
 * - A required body goes through the hand-written `requiredBody`, so that
 *   a `nil` slice is sent as `[]` and not left out. A body that can be
 *   absent is sent only when it is not `nil`.
 * - A body of another JSON media type than `application/json` names its
 *   type: `withContentType("application/merge-patch+json")`.
 */
export class RequestBody {
  value: string
  contentType: Maybe<ContentTypeOption>

  constructor({ required, contentType }: RequestBodyArgs) {
    this.value = required ? 'requiredBody(body)' : 'body'

    this.contentType = contentType === 'application/json'
      ? nothing
      : new Present(new ContentTypeOption(contentType))
  }
}

/** The option that names the media type of a body. */
class ContentTypeOption {
  contentType: string

  constructor(contentType: string) {
    this.contentType = toStringLiteral(contentType)
  }

  toString(): string {
    return `withContentType(${this.contentType})`
  }
}

/**
 * The headers of a request, from the options of the method. `opts` can be
 * `nil`, and a field that is absent sets no header.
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
