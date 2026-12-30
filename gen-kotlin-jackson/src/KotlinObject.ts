import { camelCase } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import { KtAnnotation, KtParameterList, KtSnippet, sanitize } from '@skmtc/lang-kotlin'
import type { KtParameterArgs } from '@skmtc/lang-kotlin'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toKotlinValue } from './Kotlin.ts'
import { applyModifiers, isNullish } from './modifiers.ts'
import { JACKSON_ANNOTATION_PACKAGE, JSON_PROPERTY } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type KotlinObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object reached as a VALUE. From core 0.72 the parser makes each object
 * of the document a component, so a property, an item or a body has a
 * `$ref` and never reaches this class. What does reach it is the value of
 * a component that has no properties: a map renders `Map<String, T>`, and
 * an empty object renders `Map<String, Any?>` (an unconstrained schema
 * means "any object", so the map IS its type, not a fallback). An object
 * model with properties never reaches this class: `KotlinProjection`
 * builds its declaration directly (see shape.ts).
 *
 * Kotlin has no anonymous class, so an object with properties has no form
 * in a type position, and the router throws for it.
 */
export class KotlinObject extends KtSnippet {
  type = 'object' as const
  /** Part of the TypeSystemObject contract. A type position has no properties to declare. */
  objectProperties: Maybe<KotlinObjectProperties> = nothing
  /** The type of a map. `nothing` for an object that says nothing about its keys. */
  recordProperties: Maybe<KotlinRecord>
  modifiers: Modifiers

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
    }: KotlinObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    if (!isEmpty(objectSchema.properties)) {
      throw new Error(
        `${objectSchema.stackTrail.toSchemaPointer()} is an object where a type is written, which gen-kotlin-jackson cannot render: Kotlin can only name a data class there. The parser makes each object of the document a component, so such a position has a $ref.`,
      )
    }

    this.recordProperties = objectSchema.additionalProperties.map((schema) =>
      new KotlinRecord({ context, generatorKey, destinationPath, schema })
    )
  }

  override toString(): string {
    // SLOT(object-empty): an unconstrained object schema means "any
    // object", so `Map<String, Any?>` is its type.
    return applyModifiers(this.recordProperties.valueOr('Map<String, Any?>'), this.modifiers)
  }
}

type Visibility = {
  readOnly: boolean
  writeOnly: boolean
}

type KotlinObjectPropertiesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  properties: Record<string, OasSchema | OasRef<'schema'> | CustomValue>
  required: OasObject['required']
  generatorKey: GeneratorKey
  /**
   * The object's `additionalProperties` channel, when it coexists with
   * declared properties — renders as a `@JsonAnySetter`/`@JsonAnyGetter`
   * catch-all map parameter appended to the primary constructor, so the
   * mixed form loses neither channel.
   */
  additionalPropertiesRecord: Maybe<KotlinRecord>
  /**
   * The claiming sealed parents' class names — renders as the inline
   * ` : Pet` clause after the parameter list (`KtDefinition`'s value
   * renders everything after the head). Same package by the export-path
   * policy, so no import is involved — which is also what satisfies
   * Kotlin's sealed rule (subtypes live in the parent's package).
   */
  supertypes?: string[]
  /**
   * Wire keys to drop from the parameter list — each claiming parent's
   * `discriminator.propertyName`. The `@JsonTypeInfo` class discriminator
   * carries the tag; a declared property would collide with it. Filtered
   * BEFORE the property walk, so the walk does not insert the model of
   * the discriminator's enum.
   */
  omittedProperties?: Set<string>
}

/**
 * The primary-constructor property list of a `data class` — the VALUE
 * that renders after the `data class Name` head, parentheses included.
 *
 * Exported because `KotlinProjection` builds it directly for a top-level
 * object model: the declaration shell only makes sense where there is a
 * name to attach it to.
 */
export class KotlinObjectProperties extends KtSnippet {
  properties: Record<string, TypeSystemValue>
  required: readonly string[]
  /** Per-property readOnly/writeOnly — see SLOT(visibility). */
  visibility: Record<string, Visibility>
  parameterList: KtParameterList
  /** The claiming sealed parents' names — the inline ` : Pet` clause. */
  supertypes: string[]
  supertypeClause: Maybe<SupertypeClause>

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      properties,
      required,
      additionalPropertiesRecord,
      supertypes = [],
      omittedProperties = new Set(),
    }: KotlinObjectPropertiesArgs,
  ) {
    super({ context, generatorKey })

    this.required = required
    this.supertypes = supertypes
    this.supertypeClause = supertypes.length === 0
      ? nothing
      : new Present(new SupertypeClause(supertypes))

    // Discriminator omission happens BEFORE the walk: a walked
    // discriminator schema would insert the model of its enum.
    const propertyEntries = Object.entries(properties).filter(
      ([key]) => !omittedProperties.has(key),
    )

    // The property loop: every value comes from the router — a snippet,
    // never rendered text. Optionality flows into each leaf's modifiers.
    this.properties = Object.fromEntries(
      propertyEntries.map(([key, property]) => [
        key,
        toKotlinValue({
          destinationPath,
          schema: property,
          required: required.includes(key),
          context,
        }),
      ]),
    )

    this.visibility = Object.fromEntries(
      propertyEntries.map(([key, property]) => [
        key,
        {
          readOnly: 'readOnly' in property && property.readOnly,
          writeOnly: 'writeOnly' in property && property.writeOnly,
        },
      ]),
    )

    // SLOT(object-properties): the Kotlin name is chosen first, then the
    // wire-name annotation is decided by comparing the two — sanitization
    // and renaming are different jobs that compose (skmtc-lang-kotlin §7).
    //
    // SLOT(visibility): this.visibility[key] carries readOnly/writeOnly.
    // Ignored here — Jackson DTOs are single-variant, and splitting them
    // into request/response classes is a `variant`-threading decision, not
    // a per-property one.
    const parameters: KtParameterArgs[] = propertyEntries.map(
      ([key, property]) => {
        // The default follows the modifiers of the value, which give the
        // type its `?`. A reference holds the `nullable` of its target too.
        // A custom value has no modifiers.
        const value = this.properties[key]

        const modifiers: Modifiers = 'modifiers' in value ? value.modifiers : {
          required: required.includes(key),
          nullable: 'nullable' in property ? property.nullable : false,
        }

        const name = sanitize(camelCase(key), { type: 'identifier' })

        // A backticked keyword still EQUALS its wire key, so it needs no
        // annotation — `name.name` is the name without backticks.
        const annotations = name.name === key ? [] : [
          new KtAnnotation({
            context,
            destinationPath,
            name: JSON_PROPERTY,
            target: nothing,
            packageName: new Present(JACKSON_ANNOTATION_PACKAGE),
            args: [`"${key}"`],
          }),
        ]

        return {
          name: name.toString(),
          // The SNIPPET, not `${snippet}` — passing the rendered string
          // would strand the imports it registered. It also already owns
          // the `?`, so `nullable` stays unset here.
          type: this.properties[key],
          defaultValue: isNullish(modifiers) ? new Present('null') : nothing,
          visibility: nothing,
          annotations,
        }
      },
    )

    // The mixed form: declared properties AND arbitrary extra keys in one
    // class. Jackson's catch-all pair must sit on the backing field
    // (@field:JsonAnySetter — deserialization writes into the map) and
    // the getter (@get:JsonAnyGetter — serialization flattens it back);
    // on a bare constructor val the annotations would land on the
    // parameter, where Jackson never looks.
    const catchAll = additionalPropertiesRecord
      .map((record): KtParameterArgs[] => [{
        name: 'additionalProperties' in properties
          ? 'additionalPropertyValues'
          : 'additionalProperties',
        type: record,
        defaultValue: new Present('mutableMapOf()'),
        visibility: nothing,
        annotations: [
          new KtAnnotation({
            context,
            destinationPath,
            name: 'JsonAnySetter',
            target: new Present('field'),
            packageName: new Present(JACKSON_ANNOTATION_PACKAGE),
          }),
          new KtAnnotation({
            context,
            destinationPath,
            name: 'JsonAnyGetter',
            target: new Present('get'),
            packageName: new Present(JACKSON_ANNOTATION_PACKAGE),
          }),
        ],
      }])
      .valueOr([])

    this.parameterList = new KtParameterList([...parameters, ...catchAll])
  }

  override toString(): string {
    // The value renders everything after the declaration head: the
    // parameter list, then the inline supertype clause (` : Pet`).
    return `${this.parameterList}${this.supertypeClause}`
  }
}

/** The sealed interfaces that a data class implements: ` : Pet, Animal`. */
class SupertypeClause {
  supertypes: string[]

  constructor(supertypes: string[]) {
    this.supertypes = supertypes
  }

  toString(): string {
    return ` : ${this.supertypes.join(', ')}`
  }
}

type KotlinRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
  /**
   * Render `MutableMap` instead of `Map` — set when this record is a
   * data class's catch-all parameter, which Jackson's any-setter
   * writes into during deserialization.
   */
  mutable?: boolean
}

export class KotlinRecord extends KtSnippet {
  value: TypeSystemValue
  mutable: boolean

  constructor(
    { context, generatorKey, destinationPath, schema, mutable = false }:
      KotlinRecordArgs,
  ) {
    super({ context, generatorKey })

    this.mutable = mutable

    this.value = toKotlinValue({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    // SLOT(record): string-keyed map of this.value.
    return `${this.mutable ? 'MutableMap' : 'Map'}<String, ${this.value}>`
  }
}
