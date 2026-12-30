import { HandlerNameBase } from './base.ts'

/**
 * The name of the hand-written handler of an operation in the whole app:
 * `getApiAItems` for `/a/items`, and `getApiAItems2` for `/a-items` beside
 * it. It is never inserted: the entry reads its counter.
 */
export class HandlerName extends HandlerNameBase {}
