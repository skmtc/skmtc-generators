import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { getCustomScalar } from './scalars.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasString } from '@skmtc/core/OasString'
import type { Maybe } from '@skmtc/core/Nothing'

type TsStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsString extends TsSnippet {
  type = 'string' as const
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  constructor({ context, stringSchema, generatorKey, modifiers }: TsStringArgs) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.enums = stringSchema.enums
    this.format = stringSchema.format
    this.modifiers = modifiers
  }

  override toString(): string {
    return applyModifiers(toContent(this), this.modifiers)
  }

}

const toContent = ({ enums, format }: Pick<TsString, 'enums' | 'format'>): string => {
  // Enums always win over scalar format mapping — a string with an
  // explicit enum list has a more specific type than its format.
  // Core lists `null` only on a nullable schema, and the nullable
  // modifier adds `| null`, so the union lists the strings. An empty
  // `enum: []` accepts nothing.
  const literals = enums.map((members: Array<string | null>) => {
    const values = members.filter((value): value is string => value !== null)

    if (values.length === 0) {
      return members.includes(null) ? 'null' : 'never'
    }

    return values.map(toStringLiteral).join(' | ')
  })

  // Look up the scalar map for the given format. Built-in OpenAPI
  // formats default to `string`; unknown formats default to `unknown`
  // so the user notices and configures.
  return literals.or(format.map(format => getCustomScalar(format) ?? 'string')).valueOr('string')
}
