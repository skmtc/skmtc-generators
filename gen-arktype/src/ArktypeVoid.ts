import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'

type ArktypeVoidArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
}

export class ArktypeVoid extends TsSnippet {
  type = 'void' as const
  // `void` is not an arktype keyword — `type("void")` fails to parse. An absent
  // value is `undefined`.
  stringSyntax = 'undefined'
  atomicStringSyntax = 'undefined'

  constructor({ context, generatorKey }: ArktypeVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return JSON.stringify(this.stringSyntax)
  }
}
