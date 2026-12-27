import { toModelKey } from '@skmtc/core/refFns'
import type { OasArray } from '@skmtc/core/OasArray'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'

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
 * and to an extracted schema that it is already inside: that one is a cycle,
 * which has no end in place.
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

  constructor({ schema, open }: PlacementArgs) {
    this.schema = schema

    if (schema.isRef()) {
      const key = toModelKey(schema)
      const extracted =
        schema.isExtracted() && !open.has(key)
          ? new Placement({ schema: schema.resolve(), open: new Set([...open, key]) })
          : undefined

      this.target = extracted?.target ?? schema
      this.arrays = extracted?.arrays ?? 0
      this.open = extracted?.open ?? open
    } else if (schema.type === 'array') {
      const items = new Placement({ schema: schema.items, open })

      this.target = items.target
      this.arrays = items.arrays + 1
      this.open = items.open
    } else {
      this.target = schema
      this.arrays = 0
      this.open = open
    }
  }
}
