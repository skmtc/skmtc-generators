// The entry loads the classes in the order that the cycle of `base.ts` needs.
import './mod.ts'
import { assertEquals } from '@std/assert'
import { OasOperation } from '@skmtc/core/OasOperation'
import { ClientRequest } from './ClientRequest.ts'
import { fillers } from '@skmtc/core/testing'

const operation = new OasOperation({
  ...fillers.OasOperation,
  path: '/pets',
  method: 'get',
  pathItem: undefined,
  responses: {},
})

/** A clone that reads the bytes of the response. */
class BytesStep {
  toString(): string {
    return '.bytes()'
  }
}

class BytesRequest extends ClientRequest {
  constructor(args: ConstructorParameters<typeof ClientRequest>[0]) {
    super(args)
    this.read = new BytesStep()
  }
}

Deno.test('the request renders each of its parts from its own field', () => {
  // The trap: a request that renders a chain built in its constructor keeps
  // the step that a subclass replaced.
  assertEquals(
    `${new BytesRequest({ operation, parameters: [] })}`,
    `self.request(reqwest::Method::GET, "/pets")
    .bytes()
    .await`,
  )
})
