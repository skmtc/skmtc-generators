import type { DefinitionBase } from '@skmtc/core/Definition'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { nothing } from '@skmtc/core/Nothing'
import { createFunction, PyDefinition, toPyIndexBase } from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import { ApiClass } from './ApiClass.ts'
import { CLIENT_BASE_PATH, CLIENT_PATH, type ClientParams } from './base.ts'
import type { AsyncResource, Resource } from './Resource.ts'
import { ResourceAccessor } from './ResourceAccessor.ts'

// The Index of the resources of one flavor. Its params say which flavor.
const ClientClassBase = toPyIndexBase<Resource | AsyncResource, ClientParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => `${params.flavor.prefix}Client`,
  toIdentifierType: () => ({ type: 'class' }),
  // The name of the file is fixed, as it was: it does not get the suffix of
  // generated files.
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(CLIENT_PATH, { suffix: false }),
})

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
 * It is an Index: the entry inserts the resource of each tag into it, and
 * the module of the client imports the resource.
 */
export class ClientClass extends ClientClassBase {
  accessors: PyDefinition<ResourceAccessor>[] = []
  value: ApiClass

  constructor(args: IndexConstructorArgs<ClientParams>) {
    super(args)

    const { context, params } = args

    this.value = new ApiClass({
      context,
      destinationPath: this.settings.exportPath,
      baseName: params.flavor.clientBase,
      basePath: CLIENT_BASE_PATH,
      description: nothing,
      members: this.accessors,
    })
  }

  /** Adds a resource, and its accessor unless the client has one of that name. */
  override addDefinition(definition: DefinitionBase<Resource | AsyncResource>): void {
    super.addDefinition(definition)

    const name = definition.value.params.accessorName

    if (this.accessors.some((accessor) => accessor.identifier.name === name)) {
      return
    }

    this.accessors.push(
      new PyDefinition({
        context: this.context,
        identifier: createFunction(name),
        value: new ResourceAccessor({
          context: this.context,
          resourceName: definition.identifier.name,
          destinationPath: this.settings.exportPath,
        }),
      }),
    )
  }

  override toString(): string {
    return `${this.value}`
  }
}
