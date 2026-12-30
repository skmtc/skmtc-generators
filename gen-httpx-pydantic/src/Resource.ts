import type { DefinitionBase } from '@skmtc/core/Definition'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { toPyIndexBase } from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import { ApiClass } from './ApiClass.ts'
import {
  ASYNC,
  type Flavor,
  RESOURCE_BASE_PATH,
  type ResourceParams,
  SYNC,
  toResourceName,
  toResourcePath,
} from './base.ts'
import type { AsyncResourceMethod, ResourceMethod } from './ResourceMethod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResourceClassArgs = {
  context: GenerateContextType
  params: ResourceParams
  flavor: Flavor
  destinationPath: WorkspacePath
  members: DefinitionBase[]
}

/** The class of one resource in one flavor, with the description of its tag. */
class ResourceClass extends ApiClass {
  constructor(
    { context, params, flavor, destinationPath, members }: ResourceClassArgs,
  ) {
    const tag = context.document.value.tags
      .find((tag) => toResourceName(tag.name) === params.resourceName)

    super({
      context,
      destinationPath,
      baseName: flavor.resourceBase,
      basePath: RESOURCE_BASE_PATH,
      description: Maybe.fromUndefined(tag).map((tag) => tag.description),
      members,
    })
  }
}

const ResourceBase = toPyIndexBase<ResourceMethod, ResourceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.resourceName,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(toResourcePath(params)),
})

/** The blocking class of a resource: one method for each of its operations. */
export class Resource extends ResourceBase {
  value: ResourceClass

  constructor(args: IndexConstructorArgs<ResourceParams>) {
    super(args)

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new ResourceClass({
      context: args.context,
      params: args.params,
      flavor: SYNC,
      destinationPath: this.settings.exportPath,
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

const AsyncResourceBase = toPyIndexBase<AsyncResourceMethod, ResourceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => `${ASYNC.prefix}${params.resourceName}`,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(toResourcePath(params)),
})

/** The `asyncio` class of a resource, in the module of the blocking one. */
export class AsyncResource extends AsyncResourceBase {
  value: ResourceClass

  constructor(args: IndexConstructorArgs<ResourceParams>) {
    super(args)

    this.value = new ResourceClass({
      context: args.context,
      params: args.params,
      flavor: ASYNC,
      destinationPath: this.settings.exportPath,
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
