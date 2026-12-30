import { nothing } from '@skmtc/core/Nothing'
import { PhpConstructor, PhpParameter } from '@skmtc/lang-php/PhpMethod'
import { TRANSPORT_NAME, TRANSPORT_PROPERTY } from './base.ts'

/**
 * The constructor of the client and of each service: it takes the
 * hand-written transport, and keeps it as a private property.
 *
 * ```php
 * public function __construct(
 *     private ApiTransport $transport,
 * ) {
 * }
 * ```
 */
export class TransportConstructor extends PhpConstructor {
  constructor() {
    super({
      parameters: [
        new PhpParameter({
          name: TRANSPORT_PROPERTY,
          type: TRANSPORT_NAME,
          modifiers: ['private'],
          defaultValue: nothing,
          description: nothing,
        }),
      ],
    })
  }
}
