import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { PhpDtoBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toPhpDtoModelValue } from './PhpDto.ts'
import type { PhpDtoClass } from './PhpDtoClass.ts'
import type { PhpDtoEnum } from './PhpDtoEnum.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a class for an object with properties, and a backed enum for
 * a string with an enum.
 *
 * ```php
 * /**
 *  * An order.
 *  *\/
 * final readonly class Order implements \JsonSerializable { … }
 *
 * enum OrderStatus: string { … }
 * ```
 */
export class PhpDtoProjection extends PhpDtoBase {
  value: PhpDtoClass | PhpDtoEnum
  // The doc comment above the declaration: PHP's definition reads it here.
  description: string | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toPhpDtoModelValue({
      schema: context.resolveSchemaRefOnce(ref),
      destinationPath,
      context,
      name: new PhpName(settings.identifier.name),
    })

    this.description = this.value.description
  }

  override toString(): string {
    return `${this.value}`
  }
}
