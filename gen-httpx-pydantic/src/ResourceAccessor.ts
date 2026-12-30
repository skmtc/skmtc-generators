import type { GenerateContextType } from '@skmtc/core/generate'
import { nothing } from '@skmtc/core/Nothing'
import {
  PyFunctionValue,
  PyParameter,
  PyParameters,
  PySnippet,
} from '@skmtc/lang-python'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResourceAccessorArgs = {
  context: GenerateContextType
  /** The class of the resource, as the engine names it. */
  resourceName: string
  destinationPath: WorkspacePath
}

/**
 * What the accessor of a resource renders after its name. The client
 * makes the resource on the first read and keeps it.
 *
 * ```python
 * @cached_property
 * def pets(self) -> PetsResource:
 *     return PetsResource(self)
 * ```
 */
export class ResourceAccessor extends PySnippet {
  decorators = ['cached_property']
  resourceName: string
  value: PyFunctionValue

  constructor({ context, resourceName, destinationPath }: ResourceAccessorArgs) {
    super({ context })

    this.resourceName = resourceName

    this.value = new PyFunctionValue({
      parameters: new PyParameters({
        positional: [
          new PyParameter({ name: 'self', type: nothing, defaultValue: nothing }),
        ],
      }),
      returnType: this.resourceName,
      description: nothing,
      statements: [new ResourceConstruction(this.resourceName)],
    })

    this.register({
      imports: { functools: ['cached_property'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The statement of an accessor: `return PetsResource(self)`. */
class ResourceConstruction {
  resourceName: string

  constructor(resourceName: string) {
    this.resourceName = resourceName
  }

  toString(): string {
    return `return ${this.resourceName}(self)`
  }
}
