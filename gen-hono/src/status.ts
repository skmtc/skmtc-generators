/**
 * A response key that names one status (`200`, `404`). The other keys OpenAPI
 * allows, `default` and a range such as `4XX`, name no status a route can
 * answer with by itself, and get no route arm. A `1XX` status gets none
 * either: a `Response` cannot have one.
 */
export const isExactStatus = (code: string): boolean => /^[2-5]\d{2}$/.test(code)

/** A status that HTTP gives no body, the ones Hono's `c.json` and `c.body` refuse a body for. */
export const isContentlessStatus = (code: string): boolean => ['204', '205', '304'].includes(code)
