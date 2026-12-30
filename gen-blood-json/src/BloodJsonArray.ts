import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BloodVec } from '@skmtc/lang-blood/BloodGeneric'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { toBloodJsonType } from './BloodJson.ts'
import { BloodJsonOption } from './BloodJsonOption.ts'

type BloodJsonArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** An array: `Vec<Cake>`. */
export class BloodJsonArray extends BloodSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: BloodJsonOption

  constructor({ context, generatorKey, destinationPath, modifiers, schema }: BloodJsonArrayArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.items = toBloodJsonType({
      context,
      destinationPath,
      schema: schema.items,
      required: true,
    })
    this.annotation = new BloodJsonOption(new BloodVec(this.items), modifiers)
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
