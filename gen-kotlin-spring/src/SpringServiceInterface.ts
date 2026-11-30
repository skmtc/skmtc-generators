import { SpringServiceInterfaceBase } from './base.ts'

/**
 * One `<Tag>Service` interface — the seam the consumer implements as a
 * Spring bean. Abstract signatures only, no annotations, no Spring imports.
 *
 * An Index: each operation of the tag inserts its `fun` into it, and the
 * engine creates the interface on the first one.
 */
export class SpringServiceInterface extends SpringServiceInterfaceBase {
  override toString(): string {
    return ` {\n${this.definitions.join('\n\n')}\n}`
  }
}
