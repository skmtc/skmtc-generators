import { TsSnippet } from '@skmtc/lang-typescript'
import { toValibotValue } from './Valibot.ts'
import { applyModifiers } from './applyModifiers.ts'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class ValibotArray extends TsSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    modifiers,
    schema
  }: ValibotArrayArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toValibotValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context
    })

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    const content = `v.array(${this.items})`
    return applyModifiers(content, this.modifiers)
  }
}
