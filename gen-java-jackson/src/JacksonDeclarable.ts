import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'

/**
 * A schema that Java can declare as a type of its own: an object, a
 * string and a union.
 *
 * Where it is the model of a file, the producer renders the whole
 * declaration. The projection reads this class to know that the producer
 * needs no record around it.
 */
export class JacksonDeclarable extends JavaSnippet {}
