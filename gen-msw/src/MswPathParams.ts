import { List } from '@skmtc/core/List'
import { handleKey } from '@skmtc/lang-typescript'

/**
 * `{petId: string}`: the path parameters of a handler. MSW gives each path
 * parameter as text, whatever its schema says, and refuses another type.
 */
export class MswPathParams {
  names: string[]

  constructor(names: string[]) {
    this.names = names
  }

  toString(): string {
    const properties = this.names.map(name => `${handleKey(name)}: string`)

    return `{${new List(properties)}}`
  }
}
