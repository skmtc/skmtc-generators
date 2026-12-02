import { List, type ListArray } from '@skmtc/lang-typescript'
import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'

type ConstructorArgs = {
  context: GenerateContextType
}

export class MockRoutesList extends SnippetBase {
  list: ListArray<Stringable>
  constructor({ context }: ConstructorArgs) {
    super({ context })

    this.list = List.toArray([])
  }

  add(route: Stringable) {
    this.list.values.push(route)
  }

  override toString(): string {
    return `() => ${this.list}`
  }
}
