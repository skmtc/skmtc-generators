import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { createClass } from '@skmtc/lang-csharp/createIdentifier'
import { CsClassValue } from '@skmtc/lang-csharp/CsClassValue'
import type { CsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import { defineAndRegister } from '@skmtc/lang-csharp/register'
import { toCsOasOperationIndexBase } from '@skmtc/lang-csharp/toCsOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT_NAME,
  CLIENT_PARAMETER,
  CLIENT_SERVICES_PATH,
  OperationTag,
  TagDescription,
} from './base.ts'
import { ClientServices, ServiceAccessor } from './ClientServices.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toCsOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => new OperationTag(operation).serviceName,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => new OperationTag(operation).servicePath,
})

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

    // The engine adds the suffix of generated files to the file of a
    // service. The file of the client's services gets the same one.
    const destinationPath = applyGeneratedSuffix(
      CLIENT_SERVICES_PATH,
      context.settings?.generatedSuffix ?? '.generated',
    )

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
      new ServiceAccessor({ tag, description: this.description }),
    )
  }

  override toString(): string {
    return `${this.value}`
  }
}
