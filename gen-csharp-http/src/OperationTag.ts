import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { toTag } from './base.ts'

type OperationTagArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/**
 * What the document says about the tag of an operation. The class of a
 * service and its property of the client read the same description from
 * it.
 */
export class OperationTag {
  description: string | undefined

  constructor({ context, operation }: OperationTagArgs) {
    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.description = document?.tags
      ?.find((tag) => tag.name === toTag(operation))
      ?.description
  }
}
