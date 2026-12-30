import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'
import type { ScalaDefinition } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaQualified } from '@skmtc/lang-scala/ScalaQualified'
import { register } from '@skmtc/lang-scala/register'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * Where the enum of an inline string with one value is declared. Scala
 * has no type of one string that a field can write in place, so such a
 * string is an enum with a name. Its producer declares that enum in a
 * scope, and writes the name that the scope gives.
 *
 * The parser makes each other inline enum, object and union a component,
 * so only an enum of one value needs a scope.
 *
 * - {@link CompanionScope}: the companion of the class that has the
 *   property. `Cat.Kind`.
 * - {@link FileScope}: the file itself, for a schema that no class holds:
 *   a parameter of an operation, the items of a type alias.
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
  /** The class that has the companion, as code writes it: `Cat`. */
  owner: Stringable
  /** The name of the class in its own scope: a type of the companion cannot have it. */
  ownerName: string
}

/**
 * The companion of a case class. A type that is declared there has a
 * name that no model can have (`Cat.Kind`), so it never clashes with a
 * component, and two classes can each have a type named `Kind`.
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
  destinationPath: WorkspacePath
}

/**
 * A file. A type that is declared there is a type of the package, and
 * code writes its name as it is: `GetApiPetsKind`.
 */
export class FileScope implements ScalaCirceScope {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
