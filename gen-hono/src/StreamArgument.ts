import { SnippetBase } from '@skmtc/core/SnippetBase'

/** `body: c.req.raw.body`: the unread stream of the request body, passed to the handler. */
export class StreamArgument extends SnippetBase {
  override toString(): string {
    return 'body: c.req.raw.body'
  }
}
