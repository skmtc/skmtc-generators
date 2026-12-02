import { SnippetBase } from '@skmtc/core/SnippetBase'

/**
 * A `default` response with no content. It comes after the `switch`: the
 * handler returned a status that has no case, and the route serves it with
 * that status and no body.
 */
export class EmptyFallback extends SnippetBase {
  override toString(): string {
    return 'return c.body(null, result.status)'
  }
}
