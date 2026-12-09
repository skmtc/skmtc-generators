import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Maybe } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import { PhpName } from '@skmtc/lang-php/PhpName'
import {
  GENERATOR_ID,
  PhpDtoBase,
  PhpDtoEnumDeclaration,
  toPhpDtoModelDeclaration,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { PhpDtoClass } from './PhpDtoClass.ts'
import { PhpDtoEnum } from './PhpDtoEnum.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a class for an object with properties, and a backed enum for
 * a string or an integer with an `enum`.
 *
 * ```php
 * /**
 *  * An order.
 *  *\/
 * final readonly class Order implements \JsonSerializable { … }
 *
 * enum OrderStatus: string { … }
 * ```
 *
 * `base.ts` says which of the two a schema is (`toPhpDtoDeclarationValue`).
 */
export class PhpDtoProjection extends PhpDtoBase {
  value: PhpDtoClass | PhpDtoEnum
  // The doc comment above the declaration: PHP's definition reads it here.
  description: Maybe<string>

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const declaration = toPhpDtoModelDeclaration({ context, ref })
    const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

    this.value = declaration instanceof PhpDtoEnumDeclaration
      ? new PhpDtoEnum({ context, generatorKey, declaration })
      : new PhpDtoClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema: declaration.schema,
        name: new PhpName(settings.identifier.name),
        inPlace: [],
      })

    this.description = this.value.description
  }

  override toString(): string {
    return `${this.value}`
  }
}
