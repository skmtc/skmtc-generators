import { PyClassValue, PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'

type ApiClassArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The hand-written class that this one extends, and its module. */
  baseName: string
  basePath: string
  description: Maybe<string>
  /** The members of the class: the `definitions` of its Index. */
  members: Stringable[]
}

/**
 * What a resource class and a client class render after their name: a
 * hand-written base, and one member for each operation or resource.
 *
 * ```python
 * class PetsResource(SyncAPIResource):
 *     """Everything about your pets."""
 *
 *     def get_api_pets(self) -> list[Pet]: ...
 * ```
 */
export class ApiClass extends PySnippet {
  value: PyClassValue

  constructor(
    { context, destinationPath, baseName, basePath, description, members }:
      ApiClassArgs,
  ) {
    super({ context })

    this.value = new PyClassValue({
      bases: [baseName],
      // `PyClassValue` takes the text itself, or `undefined` for none.
      description: description.valueOr(undefined),
      members,
      separator: '\n\n',
    })

    this.register({
      imports: { __future__: ['annotations'], [basePath]: [baseName] },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
