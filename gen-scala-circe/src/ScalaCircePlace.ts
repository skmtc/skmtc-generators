import type { ScalaEntityType } from '@skmtc/lang-scala/createIdentifier'
import type { ScalaCirceScope } from './ScalaCirceScope.ts'

type ScalaCircePlaceArgs = {
  scope: ScalaCirceScope
  name: string
  declares?: ScalaEntityType
}

/**
 * Where a schema renders, as the router needs to know it.
 *
 * Scala writes three schemas in two ways:
 *
 * - An object with properties is a case class where it is declared, and
 *   the name of that class where a type is written.
 * - A string with an enum is an enum where it is declared, and the name
 *   of that enum where a type is written.
 * - A `$ref` is the name of its target where it is declared, and an
 *   `Option` of it where a type is written and the value can be absent.
 */
export class ScalaCircePlace {
  /** The scope that declares a type that the schema needs: see `ScalaCirceScope.ts`. */
  scope: ScalaCirceScope
  /**
   * The name of the declaration that the schema is the value of, or the
   * name that a type gets when the schema needs one: `ShipTo` for the
   * property `ship_to`.
   */
  name: string
  /**
   * The kind of the declaration that the schema is the value of, from
   * `toIdentifierType` in `base.ts`. With none, the schema is written as
   * a type: in a field, in a list, in a parameter.
   */
  declares: ScalaEntityType | undefined

  constructor({ scope, name, declares }: ScalaCircePlaceArgs) {
    this.scope = scope
    this.name = name
    this.declares = declares
  }
}
