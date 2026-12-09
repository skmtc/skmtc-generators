import type { DefinitionBase } from '@skmtc/core/Definition'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { toPyOasOperationIndexBase } from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import { ApiClass } from './ApiClass.ts'
import {
  ASYNC,
  type Flavor,
  RESOURCE_BASE_PATH,
  SYNC,
  toResourceName,
  toResourcePath,
  toTag,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ResourceClassArgs = {
  context: GenerateContextType
  operation: OasOperation
  flavor: Flavor
  destinationPath: string
  members: DefinitionBase[]
}

/** The class of one resource in one flavor, with the description of its tag. */
class ResourceClass extends ApiClass {
  constructor(
    { context, operation, flavor, destinationPath, members }: ResourceClassArgs,
  ) {
    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    const tag = document?.tags?.find((tag) => tag.name === toTag(operation))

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

const ResourceBase = toPyOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toResourceName(operation),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toResourcePath(operation),
})

/** The blocking class of a resource: one method for each of its operations. */
export class Resource extends ResourceBase {
  value: ResourceClass

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new ResourceClass({
      context: args.context,
      operation: args.operation,
      flavor: SYNC,
      destinationPath: this.settings.exportPath,
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

const AsyncResourceBase = toPyOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) =>
    `${ASYNC.prefix}${toResourceName(operation)}`,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toResourcePath(operation),
})

/** The `asyncio` class of a resource, in the module of the blocking one. */
export class AsyncResource extends AsyncResourceBase {
  value: ResourceClass

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.value = new ResourceClass({
      context: args.context,
      operation: args.operation,
      flavor: ASYNC,
      destinationPath: this.settings.exportPath,
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
