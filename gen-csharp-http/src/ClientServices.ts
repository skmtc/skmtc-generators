import type { GenerateContextType } from '@skmtc/core/generate'
import { CsDocComment } from '@skmtc/lang-csharp/CsDocComment'
import { CsRecord } from '@skmtc/lang-csharp/CsRecord'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import type { OperationTag, TagDescription } from './base.ts'

/**
 * The generated part of the client: one property for each service. The
 * hand-written `ApiClient` is partial, so a caller writes `client.Pets`.
 *
 * ```csharp
 * public sealed partial class ApiClient
 * {
 *     private PetsService? _petsService;
 *
 *     /// <summary>
 *     /// Everything about your pets.
 *     /// </summary>
 *     public PetsService Pets => _petsService ??= new(this);
 * }
 * ```
 *
 * It is an accumulator: each service adds its property when it is made.
 */
export class ClientServices extends CsSnippet {
  accessors: ServiceAccessor[] = []
  body: CsRecord

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The body reads its array when it renders: the services arrive later.
    this.body = new CsRecord(this.accessors)
  }

  override toString(): string {
    return `${this.body}`
  }
}

type ServiceAccessorArgs = {
  tag: OperationTag
  /** The class of the service as the engine names it: a counter follows the name when a model has it too. */
  serviceName: string
  description: TagDescription
}

/**
 * One service of the client: a property, and the field that keeps the
 * service. The first read makes the service, and each later read gives
 * the same one.
 *
 * ```csharp
 * private PetsService? _petsService;
 *
 * public PetsService Pets => _petsService ??= new(this);
 * ```
 */
export class ServiceAccessor {
  name: string
  fieldName: string
  serviceName: string
  comment: CsDocComment

  constructor({ tag, serviceName, description }: ServiceAccessorArgs) {
    this.name = tag.accessorName
    this.fieldName = tag.fieldName
    this.serviceName = serviceName
    this.comment = new CsDocComment(description)
  }

  toString(): string {
    return `private ${this.serviceName}? ${this.fieldName};

${this.comment}public ${this.serviceName} ${this.name} => ${this.fieldName} ??= new(this);`
  }
}
