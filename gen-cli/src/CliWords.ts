import invariant from 'tiny-invariant'

/** Arguments for {@link CliWords}. */
type CliWordsArgs = {
  /** The name as written: a path segment, a parameter name, a group name. */
  text: string
}

/**
 * A name as lower-case words, so that it has one spelling in each casing.
 *
 * Words split at `-`, `_`, other characters that are not letters or digits,
 * and at two changes of case. One is where a lower-case letter or a digit
 * meets a capital: `getByID` is `get by id`, `ipv4Cidr` is `ipv4 cidr`. The
 * other is in a run of capitals, before a capital that starts a word of
 * three letters or more: `hideIPAddress` is `hide ip address`. A shorter
 * end stays with the run: `signedURLs` is `signed urls`, `IPv6` is `ipv6`.
 * A digit stays with the word before it: `x1b` is one word.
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

  constructor({ text }: CliWordsArgs) {
    const spaced = text.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z]{2,})/g, '$1 $2')

    // One `-` between two words, and none before the first or after the last.
    this.kebab = spaced.replace(/[^A-Za-z\d]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

    invariant(this.kebab !== '', `'${text}' has no letters or digits to name a command with`)

    this.words = this.kebab.split('-')
    this.pascal = this.kebab.replace(/(?:^|-)(.)/g, (_, first: string) => first.toUpperCase())
    this.camel = `${this.pascal.charAt(0).toLowerCase()}${this.pascal.slice(1)}`
    this.constant = this.kebab.replaceAll('-', '_').toUpperCase()
  }
}
