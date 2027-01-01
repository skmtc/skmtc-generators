import * as v from 'valibot'

/** A value of the document that is left out. The run logs it as a warning. */
export type ExtensionProblem = {
  /** The key of the document. */
  key: string
  /** What is wrong with its value. */
  message: string
}

/** Arguments for {@link CheckedExtensions}. */
type CheckedExtensionsArgs<TEntries extends v.ObjectEntries> = {
  /** The keys to read, each with the schema of its value. */
  schema: v.ObjectSchema<TEntries, undefined>
  /** The extension fields of one object of the document. */
  fields: Readonly<Record<string, unknown>>
}

/**
 * The keys that `schema` lists, read from the extension fields of an object
 * of the document, each on its own. A document is external data, so a value
 * of the wrong type is left out with a problem sentence, not an error:
 * generation goes on, and the caller logs the problem as a warning. Keys
 * that `schema` does not list are not read.
 */
export class CheckedExtensions<TEntries extends v.ObjectEntries> {
  /** The values that passed their checks. */
  values: v.InferOutput<v.ObjectSchema<TEntries, undefined>>
  /** Each fault of a value that did not. */
  problems: ExtensionProblem[]

  constructor({ schema, fields }: CheckedExtensionsArgs<TEntries>) {
    const entries: v.ObjectEntries = schema.entries
    const read = Object.entries(fields)
      .filter(([key]) => Object.hasOwn(entries, key))
      .map(([key, value]) => ({ key, value, result: v.safeParse(entries[key], value) }))
    const valid = read.filter(({ result }) => result.success).map(({ key, value }) => [key, value])

    this.values = v.parse(schema, Object.fromEntries(valid))
    this.problems = read.flatMap(({ key, result }) =>
      (result.issues ?? []).map(({ message }) => ({ key, message }))
    )
  }
}
