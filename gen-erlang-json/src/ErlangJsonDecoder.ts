/**
 * A producer of the code that reads one JSON value into its Erlang value.
 * Each producer of a type holds the one for its schema, as its `decoder`.
 *
 * `identity` says that the code gives the value back as it is: a binary,
 * a number, or a list of them. The producer that holds such a part writes
 * the variable, and no code around it.
 */
export type ErlangJsonDecoder = {
  identity: boolean
  toString(): string
}
