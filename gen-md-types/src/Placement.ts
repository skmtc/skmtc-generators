import { toModelKey } from '@skmtc/core/refFns'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasArray } from '@skmtc/core/OasArray'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { safeResolve } from './safeResolve.ts'

/** The most values that an enum has on a row. A string, number or integer enum with more is long. */
const MAX_ROW_VALUES = 12

type PlacementArgs = {
  /** The schema at the row, as the document model gives it. */
  schema: OasSchema | OasRef<'schema'>
  /** The keys (`toModelKey`) of the extracted schemas that the row is written inside. */
  open: ReadonlySet<string>
}

/**
 * What a row writes for its schema: a link, or the schema in place.
 *
 * The parser moves each inline object, union, intersection and enum into the
 * components, and puts a `$ref` where it was. A row writes such an extracted
 * schema where the document's author wrote it. It links to any other `$ref`,
 * and to two kinds of extracted schema: one that the row is already inside,
 * which is a cycle and has no end in place, and a long enum, whose values
 * would push the next rows far down the page.
 */
export class Placement {
  /** The schema at the row. */
  schema: OasSchema | OasRef<'schema'>
  /** What the row writes, with the arrays around it left out: a `$ref` that it links to, or a schema in place. */
  target: Exclude<OasSchema, OasArray> | OasRef<'schema'>
  /** The number of arrays around the target. */
  arrays: number
  /** The keys of the extracted schemas that the target's nested rows are written inside. */
  open: ReadonlySet<string>
  /**
   * The row's schema is a `$ref` to a long enum, so its definition has the
   * values and the row has none. False for a `$ref` with an `enum` of its own
   * next to it: the definition does not have those values.
   */
  valuesInDefinition: boolean

  constructor({ schema, open }: PlacementArgs) {
    this.schema = schema

    if (schema.isRef()) {
      const key = toModelKey(schema)
      const enums: Maybe<readonly unknown[]> = safeResolve(schema).map(resolved =>
        resolved.type === 'string' || resolved.type === 'number' || resolved.type === 'integer'
          ? resolved.enums
          : nothing
      )

      this.valuesInDefinition =
        schema.enums.isNothing() && enums.map(values => values.length > MAX_ROW_VALUES).valueOr(false)

      const written =
        schema.origin !== 'document' && !open.has(key) && !this.valuesInDefinition
          ? new Placement({ schema: schema.resolve(), open: new Set([...open, key]) })
          : { target: schema, arrays: 0, open }

      this.target = written.target
      this.arrays = written.arrays
      this.open = written.open
    } else if (schema.type === 'array') {
      const items = new Placement({ schema: schema.items, open })

      this.target = items.target
      this.arrays = items.arrays + 1
      this.open = items.open
      this.valuesInDefinition = false
    } else {
      this.target = schema
      this.arrays = 0
      this.open = open
      this.valuesInDefinition = false
    }
  }
}
