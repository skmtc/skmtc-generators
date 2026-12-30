import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { KtAnnotation } from '@skmtc/lang-kotlin'
import { SpringServiceImplementationBase, type TagParams } from './base.ts'
import { STEREOTYPE_PACKAGE } from './lib.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'

/**
 * One `@Service class Default<Tag>Service` — a starting point for the
 * hand-written half, generated so that a large document's signatures do not
 * have to be typed out by hand.
 *
 * Every method answers `501 NOT_IMPLEMENTED` through the generated
 * `ApiErrorHandler`, so the application starts and every endpoint responds
 * before any logic exists. It is a SCAFFOLD, and each generate writes it
 * again: copy the class into a file of your own and turn
 * `emitServiceImplementations` off before writing logic into it.
 *
 * An Index: each operation of the tag inserts its `override fun`.
 */
export class SpringServiceImplementationClass extends SpringServiceImplementationBase {
  annotations: KtAnnotation[]
  description: Maybe<string>
  serviceName: string

  constructor(args: IndexConstructorArgs<TagParams>) {
    super(args)

    this.serviceName = this.context
      .insert({ projection: SpringServiceInterface, params: args.params })
      .toName()
    this.description = new Present(
      `Scaffolded implementation of ${this.serviceName} — every method answers 501. ` +
        'Each generate writes this file again: copy the class into a file of your own ' +
        'and turn `emitServiceImplementations` off before replacing a body with real logic.'
    )

    this.annotations = [
      new KtAnnotation({
        context: this.context,
        destinationPath: this.settings.exportPath,
        name: 'Service',
        target: nothing,
        packageName: new Present(STEREOTYPE_PACKAGE)
      })
    ]
  }

  override toString(): string {
    return ` : ${this.serviceName} {\n${this.definitions.join('\n\n')}\n}`
  }
}
