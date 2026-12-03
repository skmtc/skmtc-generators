import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { createClass } from '@skmtc/lang-csharp/createIdentifier'
import { CsClassValue } from '@skmtc/lang-csharp/CsClassValue'
import type { CsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import { defineAndRegister } from '@skmtc/lang-csharp/register'
import {
  CLIENT_NAME,
  CLIENT_PARAMETER,
  OperationTag,
  ServiceBase,
  TagDescription,
  toClientServicesPath,
} from './base.ts'
import { ClientServices, ServiceAccessor } from './ClientServices.ts'
import type { EnrichmentSchema } from './enrichments.ts'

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
 * it. The first operation of a tag makes the service, and the service
 * adds its property to the client: `client.Pets`.
 */
export class Service extends ServiceBase implements CsDeclared {
  // The comment above the declaration: C#'s definition reads it here.
  description: TagDescription
  value: CsClassValue

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const tag = new OperationTag(operation)

    this.description = new TagDescription({ context, tag })

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new CsClassValue({
      parameters: [
        new CsParameter({ name: CLIENT_PARAMETER, type: CLIENT_NAME }),
      ],
      members: this.definitions,
    })

    const destinationPath = toClientServicesPath(context)

    const found = context.findDefinition({
      name: CLIENT_NAME,
      exportPath: destinationPath,
    })?.value

    const client = found instanceof ClientServices
      ? found
      : defineAndRegister(context, {
        identifier: createClass(CLIENT_NAME),
        value: new ClientServices({ context }),
        destinationPath,
      }).value

    client.accessors.push(
      new ServiceAccessor({
        tag,
        serviceName: this.settings.identifier.name,
        description: this.description,
      }),
    )
  }

  override toString(): string {
    return `${this.value}`
  }
}
