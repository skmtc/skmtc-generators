import type { GenerateContextType } from '@skmtc/core/generate'
import { nothing } from '@skmtc/core/Nothing'
import type { OasArray } from '@skmtc/core/OasArray'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY } from './base.ts'
import { type JacksonType, toJacksonValue } from './Jackson.ts'
import { LIST } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
}

/** An array: `List<Pet>`. */
export class JacksonArray extends JavaSnippet {
  list: JavaTypeName
  items: JacksonType

  constructor(
    { context, destinationPath, schema }: JacksonArrayArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })

    this.list = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: LIST,
    })

    this.items = toJacksonValue({
      context,
      destinationPath,
      schema: schema.items,
      model: nothing,
    })
  }

  override toString(): string {
    return `${this.list}<${this.items}>`
  }
}
