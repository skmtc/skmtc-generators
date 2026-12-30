import { List } from '@skmtc/core/List'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import { MockRoutesListBase } from './base.ts'

/** `() => [getCakesHandler, …]`: every handler of the file, for MSW's `setupServer`. */
export class MockRoutesList extends MockRoutesListBase {
  /** The names of the handlers, in the order that the operations arrive. */
  routes: string[] = []
  list: List<string>

  constructor(args: ParamsProjectionConstructorArgs) {
    super(args)

    // The list reads its items when it renders, so it has what `add` adds.
    this.list = new List(this.routes)
  }

  add(route: string) {
    this.routes.push(route)
  }

  override toString(): string {
    return `() => [${this.list}]`
  }
}
