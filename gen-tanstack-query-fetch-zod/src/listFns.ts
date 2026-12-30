import type { OasArray } from '@skmtc/core/OasArray'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import invariant from 'tiny-invariant'

type ListKeyAndItem = {
  key: string[]
  schema: OasSchema | OasRef<'schema'>
}

export const toListKeyAndItem = (operation: OasOperation): ListKeyAndItem => {
  const response = operation
    .toSuccessSchema()
    .map(ref => ref.resolve())
    .valueOrElse(() => {
      throw new Error('Source of list key is undefined')
    })

  if (response.type === 'array') {
    return {
      key: [],
      schema: response.items
    }
  }

  if (response.type === 'object') {
    const result = Object.entries(response.properties).find(
      (entry): entry is [string, OasArray] => {
        return entry[1].type === 'array'
      }
    )

    invariant(result, 'Response object does not contain an array')

    const [key, schema] = result

    return {
      key: [key],
      schema: schema.items
    }
  }

  throw new Error('Expected to find a list key')
}

export const isListResponse = (operation: OasOperation) => {
  try {
    const { schema } = toListKeyAndItem(operation)

    // Only treat as a list when items are full records. A singular-item
    // response (e.g. /resource/{id}) may contain a scalar array property
    // like `tags: string[]` that toListKeyAndItem returns as the "list" —
    // that's not a list of rows and shouldn't drive table/select dispatch.
    const itemType = schema.resolve().type

    return itemType === 'object'
  } catch {
    return false
  }
}
