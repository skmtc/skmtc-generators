import type { OasOperation } from '@skmtc/core/OasOperation'

/** The methods that `http.Api` has an attribute for. */
const METHODS: ReadonlySet<string> = new Set([
  'get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'query', 'trace',
])

/** The text between two slashes that `http.Api` takes, with one placeholder at most. */
const SEGMENT = /^[^\p{Cc} ?#*{}]*(?:\{([^{}]+)\}[^\p{Cc} ?#*{}]*)?$/u

/**
 * What the document says about an operation that decides if a service can
 * have it. `http.Api` refuses a path with two placeholders between two
 * slashes (`/{from}-{to}.json`), and a path with a space, `?`, `#` or `*`
 * (`/items?archived=true`). A refused operation stops the whole service. So
 * such an operation is in no service.
 */
export class OperationSupport {
  hasKnownMethod: boolean
  hasKnownPath: boolean

  constructor(operation: OasOperation) {
    const parameters = operation.toParams(['path']).map(({ name }) => name)

    this.hasKnownMethod = METHODS.has(operation.method)

    this.hasKnownPath = operation.path.split('/').every((segment) => {
      const [found, placeholder] = segment.match(SEGMENT) ?? []

      return found !== undefined && found !== '..' &&
        (placeholder === undefined || parameters.includes(placeholder))
    })
  }

  /** Whether the operation gets a function. */
  get isSupported(): boolean {
    return this.hasKnownMethod && this.hasKnownPath
  }
}
