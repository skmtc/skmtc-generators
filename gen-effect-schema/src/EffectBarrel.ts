import { EffectBarrelBase } from './base.ts'

/**
 * The barrel of the schemas: the one file that exports each schema again,
 * so a project imports any of them from one place.
 *
 * ```ts
 * export { User } from './user.generated.ts'
 * ```
 */
export class EffectBarrel extends EffectBarrelBase {}
