import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { CsClassValue } from '@skmtc/lang-csharp/CsClassValue'
import type { CsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import {
  CLIENT_NAME,
  CLIENT_PARAMETER,
  ServiceBase,
  type ServiceParams,
  TagDescription,
} from './base.ts'
import { ServiceAccessor } from './ClientServices.ts'

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```csharp
 * /// <summary>
 * /// Everything about your pets.
 * /// </summary>
 * public sealed partial class PetsService(ApiClient client)
 * {
 *     public Task<Pet> GetApiPetsPetIdAsync(…) { … }
 * }
 * ```
 *
 * The constructor takes the hand-written client, and each method reads
 * it. The entry inserts the service into the generated part of the
 * client, which gets its property: `client.Pets`.
 */
export class Service extends ServiceBase implements CsDeclared {
  // The comment above the declaration: C#'s definition reads it here.
  description: Maybe<string>
  value: CsClassValue
  /** The property of the client that gives the service. */
  accessor: ServiceAccessor

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { context, params } = args

    this.description = new TagDescription({ context, params }).text

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new CsClassValue({
      parameters: [
        new CsParameter({ name: CLIENT_PARAMETER, type: CLIENT_NAME, defaultValue: nothing }),
      ],
      members: this.definitions,
    })

    this.accessor = new ServiceAccessor({
      tag: params,
      serviceName: this.settings.identifier.name,
      description: this.description,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
