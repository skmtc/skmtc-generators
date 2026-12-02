import { PhpConstructor, PhpParameter } from '@skmtc/lang-php/PhpMethod'
import { TRANSPORT_NAME, TRANSPORT_PROPERTY } from './base.ts'

/**
 * The constructor of the client and of each service: it takes the
 * hand-written transport, and keeps it as a private property.
 *
 * ```php
 * public function __construct(
 *     private Transport $transport,
 * ) {
 * }
 * ```
 */
export class TransportConstructor {
  value: PhpConstructor

  constructor() {
    this.value = new PhpConstructor({
      parameters: [
        new PhpParameter({
          name: TRANSPORT_PROPERTY,
          type: TRANSPORT_NAME,
          modifiers: ['private'],
        }),
      ],
    })
  }

  toString(): string {
    return `${this.value}`
  }
}

/** The transport where a method reads it: `$this->transport`. */
export class TransportProperty {
  toString(): string {
    return `$this->${TRANSPORT_PROPERTY}`
  }
}
