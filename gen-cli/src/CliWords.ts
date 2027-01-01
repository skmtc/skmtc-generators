import invariant from 'tiny-invariant'

/** Arguments for {@link CliWords}. */
type CliWordsArgs = {
  /** The name as written: a path segment, a parameter name, a group name. */
  text: string
  /**
   * Where a change of case splits a word. `forge`, the default, as Forge's
   * `Name`, which cf uses for command and group names: also inside a run of
   * capitals before a lower-case letter (`XMLDocument` is `xml document`)
   * and after a digit (`ipv4Cidr` is `ipv4 cidr`). `flag` as cf's generator
   * names a flag or positional from its wire name: only where a lower-case
   * letter meets a capital (`requireSignedURLs` is `require signed urls`,
   * `ipv4Cidr` is `ipv4cidr`).
   */
  split?: 'forge' | 'flag'
}

/**
 * A name as lower-case words, so that it has one spelling in each casing.
 *
 * Words split at `-`, `_`, other characters that are not letters or digits,
 * and changes of case (see {@link CliWordsArgs.split}). A digit stays with
 * the word before it. `getByID` is `get by id`, `ipv4_cidr` is `ipv4 cidr`,
 * `x1b` is one word.
 */
export class CliWords {
  words: string[]
  /** `get-by-id`: the spelling on the command line. */
  kebab: string
  /** `getById`: the spelling of a generated identifier. */
  camel: string
  /** `GetById`. */
  pascal: string
  /** `GET_BY_ID`: the spelling of an environment variable. */
  constant: string

  constructor({ text, split = 'forge' }: CliWordsArgs) {
    const spaced = split === 'flag'
      ? text.replace(/([a-z])([A-Z])/g, '$1 $2')
      : text.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')

    // One `-` between two words, and none before the first or after the last.
    this.kebab = spaced.replace(/[^A-Za-z\d]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

    invariant(this.kebab !== '', `'${text}' has no letters or digits to name a command with`)

    this.words = this.kebab.split('-')
    this.pascal = this.kebab.replace(/(?:^|-)(.)/g, (_, first: string) => first.toUpperCase())
    this.camel = `${this.pascal.charAt(0).toLowerCase()}${this.pascal.slice(1)}`
    this.constant = this.kebab.replaceAll('-', '_').toUpperCase()
  }
}
