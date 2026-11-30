/**
 * A response key that names one status (`200`, `404`). The other keys OpenAPI
 * allows, `default` and a range such as `4XX`, name no status a route can
 * answer with by itself, and get no route arm.
 */
export const isExactStatus = (code: string): boolean => /^[1-5]\d{2}$/.test(code)
