import { PySnippet } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  OasRef,
  OasSchema,
} from '@skmtc/core'
import { PydanticDict } from './PydanticObject.ts'

type PydanticExtraFieldsArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * The `additionalProperties` of a model that has properties too: the
 * type of the fields that pydantic keeps beside the declared ones.
 *
 * ```python
 * __pydantic_extra__: dict[str, int] = Field(init=False)
 * ```
 */
export class PydanticExtraFields extends PySnippet {
  values: PydanticDict

  constructor(
    { context, generatorKey, destinationPath, schema }: PydanticExtraFieldsArgs,
  ) {
    super({ context, generatorKey })

    this.values = new PydanticDict({
      context,
      generatorKey,
      destinationPath,
      schema,
    })

    this.register({ imports: { pydantic: ['Field'] }, destinationPath })
  }

  override toString(): string {
    return `__pydantic_extra__: ${this.values} = Field(init=False)`
  }
}
