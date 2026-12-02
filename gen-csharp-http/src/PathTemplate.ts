import { toStringLiteral } from '@skmtc/lang-csharp/toStringLiteral'

/** One `{name}` part of a path. */
const PLACEHOLDER = /\{([^{}]*)\}/g

/**
 * The path of an operation, as the hand-written `ApiRequest` takes it:
 * the text of the document, `"/pets/{petId}"`. The request puts the value
 * of each parameter in the place of its `{name}`.
 */
export class PathTemplate {
  path: string

  /** The names of the `{name}` parts, in the order of the path. */
  placeholders: string[]

  constructor(path: string) {
    this.path = path
    this.placeholders = Array.from(
      path.matchAll(PLACEHOLDER),
      ([, name]) => name,
    )
  }

  toString(): string {
    return toStringLiteral(this.path)
  }
}
