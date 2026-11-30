import type { GenerateContextType } from '@skmtc/core'
import { StreamArgument } from './StreamArgument.ts'
import { StreamProperty } from './StreamProperty.ts'

type StreamInputArgs = {
  context: GenerateContextType
}

/**
 * A request body that no validator parses (`application/octet-stream`, an
 * image, XML): its property in the handler's input type, and the argument
 * that passes the unread stream to the handler.
 */
export class StreamInput {
  property: StreamProperty
  argument: StreamArgument

  constructor({ context }: StreamInputArgs) {
    this.property = new StreamProperty({ context })
    this.argument = new StreamArgument({ context })
  }
}
