import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { OasVoid } from '@skmtc/core/OasVoid'
import { toRsSerdeType } from '@skmtc/gen-rust-serde'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RESULT_TYPE } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodResultArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
}

/**
 * The result of a method: the type of the success response of the
 * operation, or the error of the client.
 *
 * ```rust
 * client::Result<Vec<Pet>>
 * client::Result<()>
 * ```
 *
 * A response with no JSON gives `()`.
 */
export class MethodResult extends RsSnippet {
  type: RsGeneric

  constructor({ context, destinationPath, operation }: MethodResultArgs) {
    super({ context })

    this.type = new RsGeneric({
      name: RESULT_TYPE,
      arguments: [
        toRsSerdeType({
          schema: operation
            .toSuccessSchema()
            .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)
            .valueOrElse(() => OasVoid.empty()),
          required: true,
          destinationPath,
          context,
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.type}`
  }
}
