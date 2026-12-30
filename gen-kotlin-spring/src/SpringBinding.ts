import type { GenerateContextType } from '@skmtc/core/generate'
import { nothing, Present } from '@skmtc/core/Nothing'
import { KtAnnotation } from '@skmtc/lang-kotlin'
import { WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import type { OperationInput } from './OperationInputs.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export type SpringBindingArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  input: OperationInput
}

/**
 * The annotation that binds a controller parameter to its input:
 * `@PathVariable("id")`, `@RequestParam("verbose")`, `@RequestHeader("Api-Version")`
 * or `@RequestBody`. It registers its own import.
 */
export class SpringBinding extends KtAnnotation {
  constructor({ context, destinationPath, input }: SpringBindingArgs) {
    super({
      context,
      destinationPath,
      name: input.binding,
      target: nothing,
      packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE),
      args: input.wireName.map(name => [`"${name}"`]).valueOr([])
    })
  }
}
