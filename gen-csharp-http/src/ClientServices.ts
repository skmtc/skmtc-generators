import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { createClass } from '@skmtc/lang-csharp/createIdentifier'
import { CsDocComment } from '@skmtc/lang-csharp/CsDocComment'
import { CsRecord } from '@skmtc/lang-csharp/CsRecord'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { defineAndRegister } from '@skmtc/lang-csharp/register'
import {
  CLIENT_NAME,
  toAccessorName,
  toClientServicesPath,
  toServiceName,
} from './base.ts'
import { OperationTag } from './OperationTag.ts'

/**
 * The generated part of the client: one property for each tag. The
 * hand-written `ApiClient` is partial, so a caller writes `client.Pets`.
 *
 * ```csharp
 * public sealed partial class ApiClient
 * {
 *     /// <summary>
 *     /// Everything about your pets.
 *     /// </summary>
 *     public PetsService Pets => new(this);
 * }
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the property.
 */
export class ClientServices extends CsSnippet {
  /** The class of each service, by its property. */
  services: Map<string, string> = new Map()
  accessors: ServiceAccessor[] = []
  body: CsRecord

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The body reads its array when it renders: the services arrive later.
    this.body = new CsRecord(this.accessors)
  }

  /**
   * Adds the property of the operation's tag, unless the client has it.
   * Two tags can give one property (`pets` and `Pets`), and the client can
   * hold one of them only, so that stops the run.
   */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the property '${name}' of the ` +
          `client. Give one of the two tags another name: in the document, or with an overlay ` +
          `when the document is not yours.`,
      )
    }

    if (existing === undefined) {
      this.services.set(name, serviceName)
      this.accessors.push(
        new ServiceAccessor({
          name,
          serviceName,
          description: new OperationTag({ context: this.context, operation })
            .description,
        }),
      )
    }
  }

  override toString(): string {
    return `${this.body}`
  }
}

type ServiceAccessorArgs = {
  name: string
  serviceName: string
  description: string | undefined
}

/**
 * One service of the client: `public PetsService Pets => new(this);`. A
 * service holds the client and no more, so each read makes one.
 */
class ServiceAccessor {
  name: string
  serviceName: string
  comment: CsDocComment

  constructor({ name, serviceName, description }: ServiceAccessorArgs) {
    this.name = name
    this.serviceName = serviceName
    this.comment = new CsDocComment(description)
  }

  toString(): string {
    return `${this.comment}public ${this.serviceName} ${this.name} => new(this);`
  }
}

/** The services of the client of this run: found, or made on the first call. */
export const toClientServices = (
  context: GenerateContextType,
): ClientServices => {
  const destinationPath = toClientServicesPath(context)

  const existing = context.findDefinition({
    name: CLIENT_NAME,
    exportPath: destinationPath,
  })

  if (existing?.value instanceof ClientServices) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createClass(CLIENT_NAME),
    value: new ClientServices({ context }),
    destinationPath,
  }).value
}
