import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Stringable } from '@skmtc/core/Stringable'
import { isEmpty } from '@skmtc/core/isEmpty'
import { BloodJsonString, toBloodJsonType } from '@skmtc/gen-blood-json'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { SuccessStatus } from './SuccessStatus.ts'

type OperationResultArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
}

/**
 * What a function returns: the success response of its operation.
 *
 * - JSON: the type of its schema;
 * - no content: `()`;
 * - anything else, such as text, an image or a stream of events:
 *   `http.Response`. The client then returns the response as it came, with
 *   its status, headers and bytes.
 */
export class OperationResult extends BloodSnippet {
  status: SuccessStatus
  type: Stringable

  constructor({ context, destinationPath, operation }: OperationResultArgs) {
    super({ context })

    this.status = new SuccessStatus(operation)

    const response = operation.toSuccessResponse()?.resolve()
    const schema = response?.toSchema()

    if (this.status.isEmpty || isEmpty(response?.content ?? {})) {
      this.type = '()'
    } else if (schema === undefined) {
      this.type = 'http.Response'
    } else {
      const value = toBloodJsonType({ context, destinationPath, schema, required: true })

      // The result `str` is plain text in `http.Api`, so the quotes of a
      // JSON string would stay in it.
      this.type = value instanceof BloodJsonString && value.isText ? 'std.json.Value' : value
    }
  }

  override toString(): string {
    return `${this.type}`
  }
}
