import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { createClass } from '@skmtc/lang-php/createIdentifier'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpMethod } from '@skmtc/lang-php/PhpMethod'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { defineAndRegister } from '@skmtc/lang-php/register'
import {
  CLIENT_NAME,
  toAccessorName,
  toClientPath,
  toServiceName,
  toServicePath,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
} from './base.ts'
import {
  TransportConstructor,
  TransportProperty,
} from './TransportConstructor.ts'

/**
 * The client of the API: a class with one method for each tag, which
 * gives the service of the tag. A caller writes
 * `$client->pets()->getApiPets()`.
 *
 * ```php
 * /**
 *  * The client of the API. It has one method for each service.
 *  *\/
 * final readonly class Client
 * {
 *     public function __construct(
 *         private Transport $transport,
 *     ) {
 *     }
 *
 *     public function pets(): PetsService
 *     {
 *         return new PetsService($this->transport);
 *     }
 * }
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the service.
 */
export class Client extends PhpSnippet {
  // The doc comment above the declaration: PHP's definition reads it here.
  description = 'The client of the API. It has one method for each service.'
  destinationPath: string
  /** The method of each service that the client has. */
  names: Set<string> = new Set()
  accessors: PhpMethod[] = []
  value: PhpClassValue

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    this.destinationPath = toClientPath(context)

    // The method set reads `accessors` when it renders: the services
    // arrive later.
    this.value = new PhpClassValue({
      members: [
        new PhpMethodSet({
          members: [new TransportConstructor()],
          methods: this.accessors,
        }),
      ],
    })

    this.register({
      imports: [{ name: TRANSPORT_NAME, path: TRANSPORT_PATH }],
      destinationPath: this.destinationPath,
    })
  }

  /**
   * Adds the service of the operation's tag, unless the client has it.
   * The method and the class of a service come from the same words of the
   * tag, so one method is always one class.
   */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)

    if (this.names.has(name)) {
      return
    }

    this.names.add(name)

    this.accessors.push(
      new PhpMethod({
        name,
        modifiers: ['public'],
        parameters: [],
        returnType: serviceName,
        statements: [new PhpReturn(new ServiceInstance(serviceName))],
      }),
    )

    this.register({
      imports: [{ name: serviceName, path: toServicePath(operation) }],
      destinationPath: this.destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** A new service on the transport of the client: `new PetsService($this->transport)`. */
class ServiceInstance {
  serviceName: string
  transport: TransportProperty

  constructor(serviceName: string) {
    this.serviceName = serviceName
    this.transport = new TransportProperty()
  }

  toString(): string {
    return `new ${this.serviceName}(${this.transport})`
  }
}

/** The client of this run: found, or made on the first call. */
export const toClient = (context: GenerateContextType): Client => {
  const exportPath = toClientPath(context)
  const existing = context.findDefinition({ name: CLIENT_NAME, exportPath })

  if (existing?.value instanceof Client) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createClass(CLIENT_NAME, { modifiers: 'final readonly' }),
    value: new Client({ context }),
    destinationPath: exportPath,
  }).value
}
