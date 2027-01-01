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
 * and at three changes of case:
 *
 * - Where a lower-case letter meets a capital: `getByID` is `get by id`.
 * - Where a digit meets a capital that starts a word: `ipv4Cidr` is
 *   `ipv4 cidr`. A capital with no lower-case letter after it stays:
 *   `require2FA` is `require2fa`.
 * - After a run of two capitals or more, before a capital that starts a
 *   word: `hideIPAddress` is `hide ip address`, `getDNSByName` is
 *   `get dns by name`. One capital is not a run: `OAuth` is `oauth`. A
 *   plural and a version are not words: `signedURLs` is `signed urls`,
 *   `TLSv1` is `tlsv1`.
 *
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
    const spaced = text
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/(\d)([A-Z][a-z])/g, '$1 $2')
      // Not before a plural (`URLs`) or a version (`TLSv1`).
      .replace(/([A-Z]{2,})([A-Z](?!s(?![a-z])|v\d)[a-z])/g, '$1 $2')

    // One `-` between two words, and none before the first or after the last.
    this.kebab = spaced.replace(/[^A-Za-z\d]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

    invariant(this.kebab !== '', `'${text}' has no letters or digits to name a command with`)

    this.words = this.kebab.split('-')
    this.pascal = this.kebab.replace(/(?:^|-)(.)/g, (_, first: string) => first.toUpperCase())
    this.camel = `${this.pascal.charAt(0).toLowerCase()}${this.pascal.slice(1)}`
    this.constant = this.kebab.replaceAll('-', '_').toUpperCase()
  }
}
