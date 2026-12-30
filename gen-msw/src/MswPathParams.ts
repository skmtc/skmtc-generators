import { List } from '@skmtc/core/List'
import { handleKey } from '@skmtc/lang-typescript'

/** `petId: string`: one path parameter of a handler. */
class MswPathParam {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `${handleKey(this.name)}: string`
  }
}

/**
 * `{petId: string}`: the path parameters of a handler. MSW gives each path
 * parameter as text, whatever its schema says, and refuses another type.
 */
export class MswPathParams {
  properties: List<MswPathParam>

  constructor(names: string[]) {
    this.properties = new List(names.map(name => new MswPathParam(name)))
  }

  toString(): string {
    return `{${this.properties}}`
  }
}
