import type { DefinitionBase } from '@skmtc/core/Definition'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { CsDocComment } from '@skmtc/lang-csharp/CsDocComment'
import { CsRecord } from '@skmtc/lang-csharp/CsRecord'
import { ClientServicesBase, type ServiceParams } from './base.ts'
import type { Service } from './Service.ts'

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
 * It is an Index: the entry inserts the service of each tag into it.
 */
export class ClientServices extends ClientServicesBase {
  accessors: ServiceAccessor[] = []
  body: CsRecord

  constructor(args: IndexConstructorArgs) {
    super(args)

    // The body reads its array when it renders: the services arrive later.
    this.body = new CsRecord(this.accessors)
  }

  /** Adds a service, and its property of the client the first time. */
  override addDefinition(definition: DefinitionBase<Service>): void {
    const count = this.definitions.length

    super.addDefinition(definition)

    if (this.definitions.length > count) {
      this.accessors.push(definition.value.accessor)
    }
  }

  override toString(): string {
    return `${this.body}`
  }
}

type ServiceAccessorArgs = {
  tag: ServiceParams
  /** The class of the service as the engine names it: a counter follows the name when a model has it too. */
  serviceName: string
  /** What the document says about the tag of the service. */
  description: Maybe<string>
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
    this.comment = new CsDocComment({ summary: description, remarks: nothing })
  }

  toString(): string {
    return `private ${this.serviceName}? ${this.fieldName};

${this.comment}public ${this.serviceName} ${this.name} => ${this.fieldName} ??= new(this);`
  }
}
