import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { PydanticDict } from './PydanticObject.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type PydanticExtraFieldsArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * The `additionalProperties` of a model that has properties too: the
 * type of the fields that pydantic keeps beside the declared ones.
 *
 * ```python
 * __pydantic_extra__: dict[str, int] = Field(init=False)
 * ```
 *
 * pydantic reads the annotation, and a type checker sees an attribute
 * that narrows the one of `BaseModel`, so the line tells pyright that the
 * override is meant.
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
    return `__pydantic_extra__: ${this.values} = Field(init=False)  # pyright: ignore[reportIncompatibleVariableOverride]`
  }
}
