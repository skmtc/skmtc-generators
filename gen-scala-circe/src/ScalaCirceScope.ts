import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'
import type { ScalaDefinition } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaQualified } from '@skmtc/lang-scala/ScalaQualified'
import { register } from '@skmtc/lang-scala/register'

/**
 * Where the type of an inline schema is declared. Scala has no type with
 * named fields that a field can write in place: an inline object is a
 * case class with a name, and an inline enum is an enum with a name. The
 * producer of the inline schema declares that type in a scope, and writes
 * the name that the scope gives.
 *
 * - {@link CompanionScope}: the companion of the class that has the
 *   property. `Order.ShipTo`.
 * - {@link FileScope}: the file itself, for a schema that no class holds:
 *   the body of an operation, the items of a type alias.
 */
export type ScalaCirceScope = {
  /** The names that the scope has. A second type of one name gets a number. */
  names: ScalaNameScope
  /** The name of a type of the scope, as code outside the scope writes it. */
  toReference(name: string): Stringable
  /** Adds the declaration of a type to the scope. */
  add(definition: ScalaDefinition): void
}

type CompanionScopeArgs = {
  /** The class that has the companion, as code writes it: `Order`, `Order.ShipTo`. */
  owner: Stringable
  /** The name of the class in its own scope: a type of the companion cannot have it. */
  ownerName: string
}

/**
 * The companion of a case class. A type that is declared there has a
 * name that no model can have (`Order.ShipTo`), so it never clashes with
 * a component, and two classes can each have a type named `ShipTo`.
 *
 * The companion reads `definitions` when it renders.
 */
export class CompanionScope implements ScalaCirceScope {
  owner: Stringable
  names: ScalaNameScope
  definitions: ScalaDefinition[] = []

  constructor({ owner, ownerName }: CompanionScopeArgs) {
    this.owner = owner
    this.names = new ScalaNameScope([ownerName])
  }

  toReference(name: string): Stringable {
    return new ScalaQualified({ qualifier: this.owner, name })
  }

  add(definition: ScalaDefinition): void {
    this.definitions.push(definition)
  }
}

type FileScopeArgs = {
  context: GenerateContextType
  /** The file that gets each declaration. */
  destinationPath: string
}

/**
 * A file. A type that is declared there is a type of the package, and
 * code writes its name as it is: `CreateApiOrdersBody`.
 */
export class FileScope implements ScalaCirceScope {
  context: GenerateContextType
  destinationPath: string
  names: ScalaNameScope = new ScalaNameScope()

  constructor({ context, destinationPath }: FileScopeArgs) {
    this.context = context
    this.destinationPath = destinationPath
  }

  toReference(name: string): Stringable {
    return name
  }

  add(definition: ScalaDefinition): void {
    register(this.context, { definitions: [definition], destinationPath: this.destinationPath })
  }
}
