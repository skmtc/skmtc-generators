import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core'
import { BASE_MODEL_PATH } from './base.ts'
import { PydanticLiteral } from './PydanticLiteral.ts'

type PydanticCheckedLiteralArgs = {
  context: GenerateContextType
  destinationPath: string
  values: (number | boolean | null)[]
  /** The check of `base-files/_models.py` for the type of the values. */
  check: 'OnlyBool' | 'NotBool'
}

/**
 * An enum of booleans or integers: `Annotated[Literal[True], OnlyBool]`.
 *
 * A `Literal` takes each equal value (`1` for `True`), and in a union that
 * changes a valid value of another member. The check refuses it first.
 */
export class PydanticCheckedLiteral extends PySnippet {
  annotation: PySubscript

  constructor(
    { context, destinationPath, values, check }: PydanticCheckedLiteralArgs,
  ) {
    super({ context })

    this.annotation = new PySubscript({
      value: 'Annotated',
      items: [new PydanticLiteral({ context, destinationPath, values }), check],
    })

    this.register({
      imports: { typing: ['Annotated'], [BASE_MODEL_PATH]: [check] },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
