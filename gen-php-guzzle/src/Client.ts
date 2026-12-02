import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { createClass, FINAL_READONLY } from '@skmtc/lang-php/createIdentifier'
import { PhpPropertyAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpNew } from '@skmtc/lang-php/PhpCall'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpList } from '@skmtc/lang-php/PhpList'
import { PhpMethod } from '@skmtc/lang-php/PhpMethod'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { defineAndRegister } from '@skmtc/lang-php/register'
import { toGeneratedPath } from '@skmtc/lang-php/toGeneratedPath'
import {
  CLIENT_NAME,
  CLIENT_PATH,
  OperationService,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
  TRANSPORT_PROPERTY,
} from './base.ts'
import { TransportConstructor } from './TransportConstructor.ts'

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
 *         private ApiTransport $transport,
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
 * or makes it ({@link Client.of}), and gives it each operation. The first
 * operation of a tag adds the service.
 */
export class Client extends PhpSnippet {
  // The doc comment above the declaration: PHP's definition reads it here.
  description = 'The client of the API. It has one method for each service.'
  destinationPath: string
  /** The method of each service that the client has, by its name. */
  accessors: Map<string, ServiceAccessor> = new Map()
  value: PhpClassValue

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    this.destinationPath = toGeneratedPath(context, CLIENT_PATH)

    this.value = new PhpClassValue({
      members: [
        new PhpMethodSet({
          members: [new TransportConstructor()],
          methods: [new ServiceAccessors(this.accessors)],
        }),
      ],
    })

    this.register({
      imports: [{ name: TRANSPORT_NAME, path: TRANSPORT_PATH }],
      destinationPath: this.destinationPath,
    })
  }

  /** The client of this run: found, or made on the first call. */
  static of(context: GenerateContextType): Client {
    const exportPath = toGeneratedPath(context, CLIENT_PATH)
    const existing = context.findDefinition({ name: CLIENT_NAME, exportPath })

    return existing?.value instanceof Client
      ? existing.value
      : defineAndRegister(context, {
        identifier: createClass(CLIENT_NAME, { modifiers: FINAL_READONLY }),
        value: new Client({ context }),
        destinationPath: exportPath,
      }).value
  }

  /**
   * Adds the service of the operation's tag. The method and the class of
   * a service come from the same words of the tag, so one method is always
   * one class, and a second operation of the tag changes nothing.
   */
  add(operation: OasOperation): void {
    const service = new OperationService(operation)

    this.accessors.set(service.accessor, new ServiceAccessor(service))

    this.register({
      imports: [{ name: service.className, path: service.path }],
      destinationPath: this.destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * The method of the client that gives one service:
 *
 * ```php
 * public function pets(): PetsService
 * {
 *     return new PetsService($this->transport);
 * }
 * ```
 */
class ServiceAccessor extends PhpMethod {
  constructor({ accessor, className }: OperationService) {
    super({
      name: accessor,
      modifiers: ['public'],
      parameters: [],
      returnType: className,
      statements: [
        new PhpReturn(
          new PhpNew({
            className,
            arguments: [new PhpPropertyAccess({ name: TRANSPORT_PROPERTY })],
          }),
        ),
      ],
    })
  }
}

/**
 * The methods of the client, with a blank line between them. It reads the
 * services when it renders: they arrive after the client is made.
 */
class ServiceAccessors {
  accessors: Map<string, ServiceAccessor>

  constructor(accessors: Map<string, ServiceAccessor>) {
    this.accessors = accessors
  }

  toString(): string {
    return `${PhpList.toParagraphs(Array.from(this.accessors.values()))}`
  }
}
