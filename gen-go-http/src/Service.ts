import { Maybe } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { GoMethodSet, toGoIndexBase } from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import {
  SERVICE_BASE,
  type ServiceParams,
  toAccessorName,
  toServiceName,
  toServicePath,
  toTagName,
} from './base.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

// The Index of the methods of one tag. Its params say which tag.
const ServiceBase = toGoIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toServiceName(params.name),
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(toServicePath(params.name)),
})

/**
 * The service of one tag: a type with one method for each of its
 * operations.
 *
 * ```go
 * // Everything about your pets.
 * type PetsService service
 *
 * func (s *PetsService) GetAPIPets(…) … { … }
 * ```
 *
 * The type is made from the hand-written `service`, which holds the
 * client.
 */
export class Service extends ServiceBase {
  // The comment above the declaration: Go's definition reads it here.
  description: Maybe<string>
  /** The field of the client that holds the service: `client.Pets`. */
  accessor: string
  value: GoMethodSet

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { context, params } = args

    this.accessor = toAccessorName(params.name)

    const tag = context.document.value.tags.find((tag) => toTagName(tag.name) === params.name)

    this.description = Maybe.fromUndefined(tag).map((tag) => tag.description)

    // The method set reads `definitions` when it renders: the methods
    // arrive after this constructor.
    this.value = new GoMethodSet({
      underlying: SERVICE_BASE,
      methods: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
