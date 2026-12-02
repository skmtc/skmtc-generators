import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { toJacksonType } from './Jackson.ts'
import { LIST } from './lib.ts'

type JacksonArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** An array: `List<Pet>`. */
export class JacksonArray extends JavaSnippet {
  type = 'array' as const
  list: JavaTypeName
  items: TypeSystemValue
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }: JacksonArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.list = new JavaTypeName({ context, destinationPath, qualifiedName: LIST })

    this.items = toJacksonType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })
  }

  override toString(): string {
    return `${this.list}<${this.items}>`
  }
}
