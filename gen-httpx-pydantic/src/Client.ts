import type { DefinitionBase } from '@skmtc/core/Definition'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { nothing } from '@skmtc/core/Nothing'
import { createFunction, PyDefinition, toPyIndexBase } from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import { ApiClass } from './ApiClass.ts'
import {
  CLIENT_BASE_PATH,
  CLIENT_PATH,
  type ClientParams,
  type ResourceParams,
  toAccessorName,
  toResourceName,
} from './base.ts'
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
  /** The resources that the entry asked for, by the name of the class. */
  resources: Map<string, ResourceParams> = new Map()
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

  /**
   * The resource of a tag, for an insert into this client. Two tags can give
   * one class and two accessors: `OAuth2` and `OAuth 2` both give
   * `OAuth2Resource`. They are one resource, with the accessor of the first
   * tag that the run generates, which is the name of its module too.
   */
  claimResource(tag: string): ResourceParams {
    const resourceName = toResourceName(tag)
    const params = this.resources.get(resourceName) ??
      { resourceName, accessorName: toAccessorName(tag) }

    this.resources.set(resourceName, params)

    return params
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
