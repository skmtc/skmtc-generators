import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import {
  PyFunctionValue,
  PyParameter,
  PyParameters,
  PySnippet,
} from '@skmtc/lang-python'
import { type Flavor, toResourceName, toResourcePath } from './base.ts'

type ResourceAccessorArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
  flavor: Flavor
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

  constructor(
    { context, operation, destinationPath, flavor }: ResourceAccessorArgs,
  ) {
    super({ context })

    this.resourceName = `${flavor.prefix}${toResourceName(operation)}`

    this.value = new PyFunctionValue({
      parameters: new PyParameters({
        positional: [new PyParameter({ name: 'self' })],
      }),
      returnType: this.resourceName,
      statements: [new ResourceConstruction(this.resourceName)],
    })

    this.register({
      imports: {
        functools: ['cached_property'],
        [toResourcePath(operation)]: [this.resourceName],
      },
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
