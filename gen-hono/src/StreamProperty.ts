import { SnippetBase } from '@skmtc/core/SnippetBase'

/**
 * `body: ReadableStream<Uint8Array> | null`: a body the route does not read.
 * `null` is a request with no body.
 */
export class StreamProperty extends SnippetBase {
  override toString(): string {
    return 'body: ReadableStream<Uint8Array> | null'
  }
}
