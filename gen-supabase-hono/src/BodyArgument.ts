import { SnippetBase } from '@skmtc/core/SnippetBase'

/** `body`: the parsed request body, passed to the service. */
export class BodyArgument extends SnippetBase {
  override toString(): string {
    return 'body'
  }
}
