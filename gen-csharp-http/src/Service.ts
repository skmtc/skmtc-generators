// No own-path export in core: OasOperationIndexConstructorArgs.
import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { CsClassValue } from '@skmtc/lang-csharp/CsClassValue'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import { toCsOasOperationIndexBase } from '@skmtc/lang-csharp/toCsOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT_NAME,
  CLIENT_PARAMETER,
  toServiceName,
  toServicePath,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationTag } from './OperationTag.ts'

const ServiceBase = toCsOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toServicePath(operation),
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
 * it.
 */
export class Service extends ServiceBase {
  // The comment above the declaration: C#'s definition reads it here.
  description: string | undefined
  value: CsClassValue

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.description = new OperationTag(args).description

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new CsClassValue({
      parameters: [
        new CsParameter({ name: CLIENT_PARAMETER, type: CLIENT_NAME }),
      ],
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
