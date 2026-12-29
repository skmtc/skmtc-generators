import type { OasOperation } from '@skmtc/core/OasOperation'

/** The methods that `http.Api` has an attribute for. */
const METHODS: ReadonlySet<string> = new Set([
  'get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'query', 'trace',
])

/**
 * What the document says about an operation that decides if a service can
 * have it. `http.Api` refuses a path with two placeholders between two
 * slashes (`/{from}-{to}.json`), and a refused operation stops the whole
 * service. So such an operation is in no service.
 */
export class OperationSupport {
  hasKnownMethod: boolean
  hasKnownPath: boolean

  constructor(operation: OasOperation) {
    const parameters = operation.toParams(['path']).map(({ name }) => name)

    this.hasKnownMethod = METHODS.has(operation.method)

    this.hasKnownPath = operation.path.split('/').every((segment) => {
      const placeholders = [...segment.matchAll(/\{([^}]*)\}/g)].map(([, name]) => name)

      return placeholders.length <= 1 && placeholders.every((name) => parameters.includes(name))
    })
  }

  /** Whether the operation gets a function. */
  get isSupported(): boolean {
    return this.hasKnownMethod && this.hasKnownPath
  }
}
