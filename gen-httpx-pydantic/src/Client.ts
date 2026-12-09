import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { nothing } from '@skmtc/core/Nothing'
import {
  createClass,
  createFunction,
  defineAndRegister,
  PyDefinition,
  PySnippet,
} from '@skmtc/lang-python'
import { ApiClass } from './ApiClass.ts'
import {
  CLIENT_BASE_PATH,
  CLIENT_PATH,
  type Flavor,
  toAccessorName,
} from './base.ts'
import { ResourceAccessor } from './ResourceAccessor.ts'

type ClientClassArgs = {
  context: GenerateContextType
  flavor: Flavor
}

/**
 * The client of one flavor: one accessor for each resource.
 *
 * ```python
 * class Client(SyncAPIClient):
 *     @cached_property
 *     def pets(self) -> PetsResource:
 *         return PetsResource(self)
 * ```
 *
 * Many operations share a resource, so this is an accumulator: the entry
 * finds or makes it, and gives it each operation. The first operation of
 * a resource adds the accessor.
 */
export class ClientClass extends PySnippet {
  flavor: Flavor
  accessors: PyDefinition<ResourceAccessor>[] = []
  value: ApiClass

  constructor({ context, flavor }: ClientClassArgs) {
    super({ context })

    this.flavor = flavor

    this.value = new ApiClass({
      context,
      destinationPath: CLIENT_PATH,
      baseName: flavor.clientBase,
      basePath: CLIENT_BASE_PATH,
      description: nothing,
      members: this.accessors,
    })
  }

  /** Adds the accessor of the operation's resource, unless the client has it. */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)

    if (this.accessors.some((accessor) => accessor.identifier.name === name)) {
      return
    }

    this.accessors.push(
      new PyDefinition({
        context: this.context,
        identifier: createFunction(name),
        value: new ResourceAccessor({
          context: this.context,
          operation,
          destinationPath: CLIENT_PATH,
          flavor: this.flavor,
        }),
      }),
    )
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The client class of a flavor in this run: found, or made on the first call. */
export const toClientClass = (
  context: GenerateContextType,
  flavor: Flavor,
): ClientClass => {
  const name = `${flavor.prefix}Client`

  const existing = context.findDefinition({ name, exportPath: CLIENT_PATH })

  if (existing?.value instanceof ClientClass) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createClass(name),
    value: new ClientClass({ context, flavor }),
    destinationPath: CLIENT_PATH,
  }).value
}
