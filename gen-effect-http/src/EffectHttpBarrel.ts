import { EffectHttpBarrelBase } from './base.ts'

/**
 * The barrel of the endpoints: the one file that exports each endpoint
 * again, with the schemas that are in its file.
 *
 * ```ts
 * export { createApiSearch } from './createApiSearch.generated.ts'
 * ```
 */
export class EffectHttpBarrel extends EffectHttpBarrelBase {}
