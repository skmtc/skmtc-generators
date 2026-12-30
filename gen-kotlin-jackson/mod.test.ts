/**
 * Engine gate for @skmtc/gen-kotlin-jackson: the fixture runs through
 * the REAL pipeline and key artifacts are pinned byte-for-byte.
 * Fixture coverage: snake_case wire keys (@JsonProperty), the hard
 * keyword `object` (backticked, unannotated), enum class with wire
 * mapping, optional/nullable single-?, shared ref (Address x2 -> one
 * definition), self-recursion (Category); an inline object and enum,
 * which the parser makes components with their own files
 * (Order.metadata → OrderPropertiesMetadata, Order.priority →
 * OrderPropertiesPriority), the
 * mixed props+additionalProperties catch-all (Settings), a
 * discriminated union as sealed interface + @JsonTypeInfo/@JsonSubTypes
 * (PaymentMethod — mapped tags AND the refName-default tag), member
 * supertype clause + discriminator-property omission, the JsonNode
 * fallback for a non-qualifying union (LegacyValue), and INLINE
 * discriminated unions, which the parser makes components too: a
 * property union (Order.refund → sealed OrderPropertiesRefund, members
 * multi-parented) and an operation-position union (/checkout
 * requestBody → CreateApiCheckoutBody), written even though NO
 * operation generator runs here.
 *
 * Authored 2026-08-03 via the skmtc-model-v3 + skmtc-lang-kotlin-v3
 * skills (task1k, run kotlin-jackson-1); validated against the Reapit
 * (491 schemas) and OpenAI (1016 schemas) specs same day. Synthesis and
 * sealed-union coverage graduated from the kotlin-debug rig 2026-08-04
 * (compiler- and Jackson-round-trip-verified there).
 */
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import type { ResultsItem, ResultType } from '@skmtc/core/Results'
import { assertEquals, assertStringIncludes } from '@std/assert'
import entry from './mod.ts'

/**
 * Every `ResultType` leaf in a manifest's results tree — the VALUES
 * only. The tree's keys are subject paths and destination paths, so
 * matching a substring against the serialized tree reports an error for
 * any document whose own names contain one.
 */
const toResultTypes = (results: ResultsItem): ResultType[] => {
  return Object.values(results).flatMap((value) => {
    if (value === null) {
      return []
    }

    if (typeof value === 'string') {
      return [value]
    }

    if (Array.isArray(value)) {
      return value.flatMap((item) => (item === null ? [] : toResultTypes(item)))
    }

    return toResultTypes(value)
  })
}

const assertNoResultErrors = (manifest: { results: ResultsItem }): void => {
  assertEquals(toResultTypes(manifest.results).filter((result) => result === 'error'), [])
}

/** The inverse gate: a run that MUST fail its subjects. */
const assertHasResultError = (manifest: { results: ResultsItem }): void => {
  assertEquals(toResultTypes(manifest.results).includes('error'), true)
}

const fixture = JSON.parse(Deno.readTextFileSync(new URL('../test-support/documents/orders.kotlin-jackson.json', import.meta.url)))

const generate = (document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'gen-kotlin-jackson-test',
    spanId: 'gen-kotlin-jackson-test',
    document: { type: 'oas', value: document as never },
    // basePackage is a REQUIRED generator-scope enrichment (no default —
    // a placeholder package must never ship silently); the fixtures pin
    // com.example.models explicitly.
    settings: {
      basePath: '.',
      enrichments: {
        [entry.id]: { _generator: { basePackage: 'com.example.models' } }
      }
    },
    stackTrail: new StackTrail(['gen', 'test']),
    // Test-only cast bridging the caller-chosen EnrichmentType generic.
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })
}

/** A minimal document around the given component schemas. */
const toDocument = (schemas: Record<string, unknown>) => {
  return {
    openapi: '3.0.0',
    info: { title: 'collision-cases', version: '0.0.0' },
    paths: {},
    components: { schemas }
  }
}

Deno.test('every model renders to its own file in the fixed package', () => {
  const { artifacts, manifest } = generate()

  assertNoResultErrors(manifest)
  assertEquals(Object.keys(artifacts).toSorted(), [
    'com/example/models/Address.generated.kt',
    'com/example/models/BankTransferPayment.generated.kt',
    'com/example/models/CardPayment.generated.kt',
    'com/example/models/Category.generated.kt',
    'com/example/models/CreateApiCheckoutBody.generated.kt',
    'com/example/models/LegacyValue.generated.kt',
    'com/example/models/Order.generated.kt',
    'com/example/models/OrderItem.generated.kt',
    'com/example/models/OrderPropertiesMetadata.generated.kt',
    'com/example/models/OrderPropertiesPriority.generated.kt',
    'com/example/models/OrderPropertiesRefund.generated.kt',
    'com/example/models/OrderStatus.generated.kt',
    'com/example/models/PaymentMethod.generated.kt',
    'com/example/models/Settings.generated.kt',
    'com/example/models/StoreCreditPayment.generated.kt',
    'com/example/models/Widget.generated.kt',
    'com/example/models/WidgetPropertiesItems.generated.kt',
    'com/example/models/WidgetPropertiesProperties.generated.kt'
  ])
})

Deno.test('basePackage is a REQUIRED enrichment — configured packages land, missing config fails loudly', () => {
  const doc = toDocument({
    Order: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string' },
        metadata: { type: 'object', properties: { a: { type: 'string' } } }
      }
    }
  })

  // A real consumer package flows through the ONE path policy, for each
  // component and each model the parser makes from an inline schema.
  const configured = toArtifacts({
    traceId: 'gen-kotlin-jackson-test',
    spanId: 'base-package',
    document: { type: 'oas', value: doc as never },
    settings: {
      basePath: '.',
      enrichments: { [entry.id]: { _generator: { basePackage: 'com.acme.orders' } } }
    },
    stackTrail: new StackTrail(['gen', 'test']),
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })

  assertEquals(Object.keys(configured.artifacts).toSorted(), [
    'com/acme/orders/Order.generated.kt',
    'com/acme/orders/OrderPropertiesMetadata.generated.kt'
  ])
  assertStringIncludes(
    configured.artifacts['com/acme/orders/Order.generated.kt'],
    'package com.acme.orders'
  )

  // No default: a placeholder package must never ship silently into
  // consumer code, so an unconfigured run fails its subjects loudly.
  const missing = toArtifacts({
    traceId: 'gen-kotlin-jackson-test',
    spanId: 'base-package-missing',
    document: { type: 'oas', value: doc as never },
    settings: undefined,
    stackTrail: new StackTrail(['gen', 'test']),
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })

  assertHasResultError(missing.manifest)
  assertEquals(Object.keys(missing.artifacts), [])
})

Deno.test('property keys that spell structural markers still name their models', () => {
  const { artifacts } = generate()

  // `properties`, `items` and `schema` here are USER KEYS, not structure.
  // The parser names the model of a property from its place
  // (`Widget_properties_properties`), so each key keeps its own name.
  assertEquals(
    artifacts['com/example/models/Widget.generated.kt'],
    `package com.example.models

data class Widget(
    val properties: WidgetPropertiesProperties,
    val items: WidgetPropertiesItems? = null,
    val schema: String? = null
)
`
  )
  assertStringIncludes(
    artifacts['com/example/models/WidgetPropertiesProperties.generated.kt'],
    'data class WidgetPropertiesProperties'
  )
  assertStringIncludes(
    artifacts['com/example/models/WidgetPropertiesItems.generated.kt'],
    'data class WidgetPropertiesItems'
  )
})

Deno.test('an inline property union is a sealed model beside the other models', () => {
  const { artifacts } = generate()

  // Order.refund is an ANONYMOUS oneOf. The parser makes it the component
  // `Order_properties_refund`, so its sealed interface has its OWN file
  // in the models package: Kotlin requires sealed subtypes in the
  // parent's package, and the members are component models there. Mapped
  // tag for CardPayment, refName default for the unmapped
  // StoreCreditPayment.
  assertEquals(
    artifacts['com/example/models/OrderPropertiesRefund.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonSubTypes
import com.fasterxml.jackson.annotation.JsonTypeInfo

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "method")
@JsonSubTypes(JsonSubTypes.Type(value = CardPayment::class, name = "card"), JsonSubTypes.Type(value = StoreCreditPayment::class, name = "StoreCreditPayment"))
sealed interface OrderPropertiesRefund
`
  )

  // Type position holds the NAME; a member claimed by several parents
  // implements them all (parent-side tags make multi-parent legal in
  // Jackson — no per-member tag to conflict).
  assertStringIncludes(
    artifacts['com/example/models/Order.generated.kt'],
    'val refund: OrderPropertiesRefund? = null'
  )
  assertStringIncludes(
    artifacts['com/example/models/StoreCreditPayment.generated.kt'],
    ') : PaymentMethod, OrderPropertiesRefund'
  )
})

Deno.test('an operation-position union is declared by its MEMBERS when nothing else walks it', () => {
  const { artifacts } = generate()

  // The parser makes /checkout's requestBody union a component, so the
  // model sweep writes it. NO operation generator runs in this suite, and
  // a ` : Parent` clause over an undeclared parent must not happen.
  assertEquals(
    artifacts['com/example/models/CreateApiCheckoutBody.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonSubTypes
import com.fasterxml.jackson.annotation.JsonTypeInfo

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "method")
@JsonSubTypes(JsonSubTypes.Type(value = CardPayment::class, name = "CardPayment"), JsonSubTypes.Type(value = BankTransferPayment::class, name = "BankTransferPayment"))
sealed interface CreateApiCheckoutBody
`
  )

  assertStringIncludes(
    artifacts['com/example/models/BankTransferPayment.generated.kt'],
    ') : PaymentMethod, CreateApiCheckoutBody'
  )
})

const sealedProbeSchemas = {
  CardX: {
    type: 'object',
    required: ['kind', 'a'],
    properties: { kind: { type: 'string' }, a: { type: 'string' } }
  },
  BankX: {
    type: 'object',
    required: ['kind', 'b'],
    properties: { kind: { type: 'string' }, b: { type: 'string' } }
  },
  Unrelated: { type: 'object', properties: { x: { type: 'string' } } }
}

const sealedProbeUnion = {
  oneOf: [{ $ref: '#/components/schemas/CardX' }, { $ref: '#/components/schemas/BankX' }],
  discriminator: { propertyName: 'kind' }
}

/** The name of the one sealed interface in a run's output. */
const toSealedName = (artifacts: Record<string, string>): string | undefined => {
  return Object.values(artifacts)
    .map((kotlin) => /sealed interface (\w+)/.exec(kotlin)?.[1])
    .find((name) => name !== undefined)
}

Deno.test('a union under components/requestBodies is sealed, and its members declare it', () => {
  // The parser makes the union a component, so the scan claims its
  // members, and every model, including one with nothing to do with the
  // union, still renders.
  const { artifacts, manifest } = generate({
    openapi: '3.0.0',
    info: { title: 'requestBodies-isolation', version: '0.0.0' },
    paths: {},
    components: {
      schemas: sealedProbeSchemas,
      requestBodies: {
        Checkout: { content: { 'application/json': { schema: sealedProbeUnion } } }
      }
    }
  })

  assertNoResultErrors(manifest)
  assertStringIncludes(artifacts['com/example/models/Unrelated.generated.kt'], 'data class Unrelated')
  assertStringIncludes(
    artifacts['com/example/models/CheckoutBody.generated.kt'],
    'sealed interface CheckoutBody'
  )
  assertStringIncludes(artifacts['com/example/models/CardX.generated.kt'], ') : CheckoutBody')
})

Deno.test('a union in a webhook body is sealed, and its members declare it', () => {
  // core keeps webhooks SEPARATE from operations. The parser makes the
  // union a component all the same, with a name from its place.
  const { artifacts, manifest } = generate({
    openapi: '3.1.0',
    info: { title: 'webhooks', version: '0.0.0' },
    paths: {},
    webhooks: {
      orderEvent: {
        post: {
          requestBody: { content: { 'application/json': { schema: sealedProbeUnion } } },
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: { schemas: sealedProbeSchemas }
  })

  assertNoResultErrors(manifest)

  const sealedName = toSealedName(artifacts)

  assertEquals(sealedName?.startsWith('WebhooksOrderEvent'), true)
  assertStringIncludes(artifacts['com/example/models/CardX.generated.kt'], `) : ${sealedName}`)
})

Deno.test('a union in a response HEADER is sealed — full request-surface coverage', () => {
  // A header is one more place the parser takes a union from. The
  // members declare the sealed parent with no operation generator
  // registered.
  const { artifacts, manifest } = generate({
    openapi: '3.0.0',
    info: { title: 'header-union', version: '0.0.0' },
    paths: {
      '/meta': {
        get: {
          responses: {
            '200': { description: 'ok', headers: { 'X-Payment': { schema: sealedProbeUnion } } }
          }
        }
      }
    },
    components: { schemas: sealedProbeSchemas }
  })

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/GetApiMetaResponseXPaymentHeader.generated.kt'],
    'sealed interface GetApiMetaResponseXPaymentHeader'
  )
  assertStringIncludes(
    artifacts['com/example/models/CardX.generated.kt'],
    ') : GetApiMetaResponseXPaymentHeader'
  )
})

Deno.test('a parameter-position union names by the parameter NAME, never the array index', () => {
  // The unrelated `page` parameter ahead of `filter` is here so that the
  // name proves itself stable when a spec edit reorders parameters.
  const { artifacts, manifest } = generate({
    openapi: '3.0.0',
    info: { title: 'param-union', version: '0.0.0' },
    paths: {
      '/x': {
        get: {
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'filter', in: 'query', schema: sealedProbeUnion }
          ],
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: { schemas: sealedProbeSchemas }
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(artifacts).some((path) => /Parameters\d/.test(path)),
    false
  )
  assertStringIncludes(
    artifacts['com/example/models/GetApiXFilterParam.generated.kt'],
    'sealed interface GetApiXFilterParam'
  )
  assertStringIncludes(
    artifacts['com/example/models/CardX.generated.kt'],
    ') : GetApiXFilterParam'
  )
})

Deno.test('a union in a $ref-ed parameter is named from the component parameter', () => {
  // `OasOperation.toParams()` resolves the ref. The parser makes the
  // union under `components/parameters/Filter` a component of its own.
  const { artifacts, manifest } = generate({
    openapi: '3.0.0',
    info: { title: 'ref-param-union', version: '0.0.0' },
    paths: {
      '/x': {
        get: {
          parameters: [{ $ref: '#/components/parameters/Filter' }],
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: {
      parameters: { Filter: { name: 'filter', in: 'query', schema: sealedProbeUnion } },
      schemas: sealedProbeSchemas
    }
  })

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/FilterParam.generated.kt'],
    'sealed interface FilterParam'
  )
  assertStringIncludes(artifacts['com/example/models/CardX.generated.kt'], ') : FilterParam')
})

Deno.test('a HEADER named after a structural marker keeps its own name', () => {
  // A header named `items` names `...ItemsHeader`, never the array-items
  // marker.
  const { artifacts, manifest } = generate({
    openapi: '3.0.0',
    info: { title: 'header-named-items', version: '0.0.0' },
    paths: {
      '/meta': {
        get: {
          responses: {
            '200': { description: 'ok', headers: { items: { schema: sealedProbeUnion } } }
          }
        }
      }
    },
    components: { schemas: sealedProbeSchemas }
  })

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/GetApiMetaResponseItemsHeader.generated.kt'],
    'sealed interface GetApiMetaResponseItemsHeader'
  )
})

Deno.test('a COMPONENT named after a structural marker keeps its own name in the models of its properties', () => {
  // A component named `items` must not be read as the array-items marker.
  const { artifacts, manifest } = generate(toDocument({
    items: {
      type: 'object',
      properties: { nested: { type: 'object', properties: { a: { type: 'string' } } } }
    }
  }))

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/ItemsPropertiesNested.generated.kt'],
    'data class ItemsPropertiesNested'
  )
})

Deno.test('a component that is a reference to a reference takes the description beside it as KDoc', () => {
  // `Alias` → `Middle` → `Target`: one step from `Alias` is `Middle`, which
  // is still a reference, with its description as a string.
  const { artifacts, manifest } = generate({
    ...toDocument({
      Target: { type: 'object', properties: { id: { type: 'string' } } },
      Middle: { $ref: '#/components/schemas/Target', description: 'The middle.' },
      Alias: { $ref: '#/components/schemas/Middle' }
    }),
    openapi: '3.1.0'
  })

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/Alias.generated.kt'],
    '/** The middle. */\ntypealias Alias = Target'
  )
})

Deno.test('allOf-composed union members qualify — the canonical base-composition idiom', () => {
  // The OpenAPI spec's flagship polymorphism style: shared fields on a
  // base, members compose via allOf, parent is a discriminated oneOf.
  // No generator code handles allOf — core resolves it at PARSE time
  // (mergeIntersection flattens the composition, refs included), so the
  // member peeks as a flat object-with-properties and qualifies. This
  // pin turns that parse-time grace into a guarantee: if core's merge
  // strategy ever changes, this is the test that says so.
  const { artifacts, manifest } = generate(toDocument({
    PetBase: {
      type: 'object',
      required: ['petType', 'name'],
      properties: { petType: { type: 'string' }, name: { type: 'string' } }
    },
    Dog: {
      allOf: [
        { $ref: '#/components/schemas/PetBase' },
        { type: 'object', properties: { barkVolume: { type: 'number' } } }
      ]
    },
    Cat: {
      allOf: [
        { $ref: '#/components/schemas/PetBase' },
        { type: 'object', required: ['indoor'], properties: { indoor: { type: 'boolean' } } }
      ]
    },
    Pet: {
      oneOf: [{ $ref: '#/components/schemas/Dog' }, { $ref: '#/components/schemas/Cat' }],
      discriminator: {
        propertyName: 'petType',
        mapping: { dog: '#/components/schemas/Dog', cat: '#/components/schemas/Cat' }
      }
    }
  }))

  assertNoResultErrors(manifest)

  assertEquals(
    artifacts['com/example/models/Pet.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonSubTypes
import com.fasterxml.jackson.annotation.JsonTypeInfo

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "petType")
@JsonSubTypes(JsonSubTypes.Type(value = Dog::class, name = "dog"), JsonSubTypes.Type(value = Cat::class, name = "cat"))
sealed interface Pet
`
  )

  // The base's fields FLATTEN into each member (data classes cannot
  // extend a base with constructor properties — the sealed interface is
  // the polymorphism seam), the discriminator is omitted, and required
  // propagates through the merge (indoor is non-nullable).
  assertEquals(
    artifacts['com/example/models/Dog.generated.kt'],
    `package com.example.models

data class Dog(
    val name: String,
    val barkVolume: Double? = null
) : Pet
`
  )

  assertStringIncludes(
    artifacts['com/example/models/Cat.generated.kt'],
    'val indoor: Boolean\n) : Pet'
  )

  // The base itself stays a legitimate standalone model.
  assertStringIncludes(
    artifacts['com/example/models/PetBase.generated.kt'],
    'data class PetBase'
  )
})

Deno.test('Order pins the full render (wire names, keyword, optionality, models of inline schemas)', () => {
  const { artifacts } = generate()

  // The parser makes Order.metadata (inline object), Order.priority
  // (inline string enum) and Order.refund (inline union) components, and
  // the properties reference them by NAME: a type position never carries
  // structure.
  assertEquals(
    artifacts['com/example/models/Order.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonProperty

data class Order(
    val id: String,
    val \`object\`: String,
    val status: OrderStatus,
    val items: List<OrderItem>,
    @JsonProperty("shipping_address")
    val shippingAddress: Address,
    @JsonProperty("billing_address")
    val billingAddress: Address? = null,
    @JsonProperty("customer_notes")
    val customerNotes: String? = null,
    val metadata: OrderPropertiesMetadata? = null,
    val priority: OrderPropertiesPriority? = null,
    val payment: PaymentMethod? = null,
    val refund: OrderPropertiesRefund? = null
)
`
  )
})

Deno.test('a property needs @JsonProperty only when its name without backticks differs from its key', () => {
  const string = { type: 'string' }

  const { artifacts, manifest } = generate(
    toDocument({
      Names: {
        type: 'object',
        properties: { by: string, '-': string, object: string, user_id: string }
      }
    })
  )

  assertNoResultErrors(manifest)
  assertEquals(
    artifacts['com/example/models/Names.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonProperty

data class Names(
    val \`by\`: String? = null,
    @JsonProperty("-")
    val \`_\`: String? = null,
    val \`object\`: String? = null,
    @JsonProperty("user_id")
    val userId: String? = null
)
`
  )
})

Deno.test('discriminated union renders a sealed interface with Jackson polymorphic wiring', () => {
  const { artifacts } = generate()

  // Mapped members take their `discriminator.mapping` tag; the unmapped
  // member (StoreCreditPayment) takes the OpenAPI default — its refName.
  assertEquals(
    artifacts['com/example/models/PaymentMethod.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonSubTypes
import com.fasterxml.jackson.annotation.JsonTypeInfo

/** How the order is paid for. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "method")
@JsonSubTypes(JsonSubTypes.Type(value = CardPayment::class, name = "card"), JsonSubTypes.Type(value = BankTransferPayment::class, name = "bank_transfer"), JsonSubTypes.Type(value = StoreCreditPayment::class, name = "StoreCreditPayment"))
sealed interface PaymentMethod
`
  )
})

Deno.test('union member declares the supertype and omits the discriminator property', () => {
  const { artifacts } = generate()

  // `method` is required in the schema but OMITTED from the class — the
  // @JsonTypeInfo class discriminator carries it on the wire; a declared
  // property would collide with it.
  assertEquals(
    artifacts['com/example/models/CardPayment.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonProperty

data class CardPayment(
    @JsonProperty("last_four")
    val lastFour: String,
    @JsonProperty("expiry_month")
    val expiryMonth: Int? = null
) : PaymentMethod, CreateApiCheckoutBody, OrderPropertiesRefund
`
  )
})

Deno.test('mixed properties + additionalProperties keeps both channels via the catch-all pair', () => {
  const { artifacts } = generate()

  assertEquals(
    artifacts['com/example/models/Settings.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonAnyGetter
import com.fasterxml.jackson.annotation.JsonAnySetter

/** Arbitrary client settings. */
data class Settings(
    val theme: String,
    @field:JsonAnySetter
    @get:JsonAnyGetter
    val additionalProperties: MutableMap<String, String> = mutableMapOf()
)
`
  )
})

Deno.test('non-qualifying union falls back to the honest wire type', () => {
  const { artifacts } = generate()

  assertEquals(
    artifacts['com/example/models/LegacyValue.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.databind.JsonNode

typealias LegacyValue = JsonNode
`
  )
})

Deno.test('enum class carries per-entry wire mapping', () => {
  const { artifacts } = generate()

  assertEquals(
    artifacts['com/example/models/OrderStatus.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonProperty

enum class OrderStatus {
    @JsonProperty("pending")
    PENDING,
    @JsonProperty("paid")
    PAID,
    @JsonProperty("shipped")
    SHIPPED,
    @JsonProperty("cancelled")
    CANCELLED
}
`
  )
})

Deno.test('an enum entry is in backticks when it needs them, and EMPTY when its value has no letters or digits', () => {
  const { artifacts, manifest } = generate(
    toDocument({ Level: { type: 'string', enum: ['1', '-'] } })
  )

  assertNoResultErrors(manifest)
  assertEquals(
    artifacts['com/example/models/Level.generated.kt'],
    `package com.example.models

import com.fasterxml.jackson.annotation.JsonProperty

enum class Level {
    \`1\`,
    @JsonProperty("-")
    EMPTY
}
`
  )
})

Deno.test('self-recursion renders a nullable list of self', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['com/example/models/Category.generated.kt'],
    'val children: List<Category>? = null'
  )
})

Deno.test('date formats render java.time types, imported', () => {
  const { artifacts, manifest } = generate(
    toDocument({
      Event: {
        type: 'object',
        properties: {
          on: { type: 'string', format: 'date' },
          at: { type: 'string', format: 'date-time' },
          endedAt: { type: 'string', format: 'date-time' },
          note: { type: 'string' }
        },
        required: ['on', 'at']
      }
    })
  )

  assertNoResultErrors(manifest)
  assertEquals(
    artifacts['com/example/models/Event.generated.kt'],
    'package com.example.models\n' +
      '\n' +
      'import java.time.LocalDate\n' +
      'import java.time.OffsetDateTime\n' +
      '\n' +
      'data class Event(\n' +
      '    val on: LocalDate,\n' +
      '    val at: OffsetDateTime,\n' +
      '    val endedAt: OffsetDateTime? = null,\n' +
      '    val note: String? = null\n' +
      ')\n'
  )
})

Deno.test('an unmapped format stays String and imports nothing', () => {
  const { artifacts } = generate(
    toDocument({
      Person: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' }
        },
        required: ['id', 'email']
      }
    })
  )

  assertEquals(
    artifacts['com/example/models/Person.generated.kt'],
    'package com.example.models\n' +
      '\n' +
      'data class Person(\n' +
      '    val id: String,\n' +
      '    val email: String\n' +
      ')\n'
  )
})

Deno.test('an enum with a format is still an enum — the format describes the members', () => {
  const { artifacts } = generate(
    toDocument({
      Slot: {
        type: 'object',
        properties: {
          day: { type: 'string', format: 'date', enum: ['2026-01-01', '2026-01-02'] }
        },
        required: ['day']
      }
    })
  )

  const slot = artifacts['com/example/models/Slot.generated.kt']

  assertStringIncludes(slot, 'val day: SlotPropertiesDay')
  assertEquals(slot.includes('java.time'), false)
  assertStringIncludes(artifacts['com/example/models/SlotPropertiesDay.generated.kt'], 'enum class SlotPropertiesDay')
})

// The parser keeps an enum of one value in its place, so it has no model.
// It renders as its scalar, with the type of its format.
Deno.test('an inline enum of one value renders as its scalar', () => {
  const { artifacts, manifest } = generate(
    toDocument({
      Slot: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['slot'] },
          day: { type: 'string', format: 'date', enum: ['2026-01-01'] }
        },
        required: ['kind', 'day']
      }
    })
  )

  assertNoResultErrors(manifest)
  assertEquals(Object.keys(artifacts), ['com/example/models/Slot.generated.kt'])
  assertStringIncludes(artifacts['com/example/models/Slot.generated.kt'], 'val kind: String,\n    val day: LocalDate\n')
})

Deno.test('a member that allows one value for the discriminator has that value as its tag', () => {
  // The trap: the parser names an inline member `Pet_oneOf_0`, and no JSON
  // has such a name as a value.
  const { artifacts, manifest } = generate(
    toDocument({
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['dog'] }, bark: { type: 'boolean' } }
      },
      Pet: {
        oneOf: [
          {
            type: 'object',
            required: ['kind'],
            properties: { kind: { type: 'string', enum: ['cat'] }, meow: { type: 'boolean' } }
          },
          { $ref: '#/components/schemas/Dog' }
        ],
        discriminator: { propertyName: 'kind' }
      }
    })
  )

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/Pet.generated.kt'],
    '@JsonSubTypes(JsonSubTypes.Type(value = PetOneOf0::class, name = "cat"), JsonSubTypes.Type(value = Dog::class, name = "dog"))'
  )
})

Deno.test('a member that can be null is still named as a class in the sub types', () => {
  // The trap: a reference to a nullable class has a `?`, and `Cat?::class`
  // does not compile.
  const { artifacts, manifest } = generate(
    toDocument({
      Cat: {
        type: 'object',
        nullable: true,
        required: ['kind'],
        properties: { kind: { type: 'string' }, meow: { type: 'boolean' } }
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string' }, bark: { type: 'boolean' } }
      },
      Pet: {
        oneOf: [{ $ref: '#/components/schemas/Cat' }, { $ref: '#/components/schemas/Dog' }],
        discriminator: { propertyName: 'kind' }
      },
      Owner: {
        type: 'object',
        required: ['cat'],
        properties: { cat: { $ref: '#/components/schemas/Cat' } }
      }
    })
  )

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/Pet.generated.kt'],
    '@JsonSubTypes(JsonSubTypes.Type(value = Cat::class, name = "Cat"), JsonSubTypes.Type(value = Dog::class, name = "Dog"))'
  )
  // A property of that class keeps the `?`.
  assertStringIncludes(artifacts['com/example/models/Owner.generated.kt'], 'val cat: Cat? = null')
})

Deno.test('a required property keeps the null of its inline object or enum', () => {
  // The trap: the parser moves `nullable` to the component it makes, and
  // the property has a `$ref` with no keyword of its own.
  const { artifacts, manifest } = generate(
    toDocument({
      Order: {
        type: 'object',
        required: ['gift', 'status'],
        properties: {
          gift: { type: 'object', nullable: true, properties: { wrap: { type: 'boolean' } } },
          status: { type: 'string', nullable: true, enum: ['a', 'b'] },
          note: { type: 'object', nullable: true, properties: { text: { type: 'string' } } },
        },
      },
    })
  )

  assertNoResultErrors(manifest)
  assertStringIncludes(
    artifacts['com/example/models/Order.generated.kt'],
    'val gift: OrderPropertiesGift? = null,\n    val status: OrderPropertiesStatus? = null,\n    val note: OrderPropertiesNote? = null\n'
  )
})

Deno.test('a format naming an Object.prototype member is not a type', () => {
  const { artifacts, manifest } = generate(
    toDocument({
      Holder: {
        type: 'object',
        properties: {
          weird: { type: 'string', format: 'constructor' },
          alsoWeird: { type: 'string', format: 'toString' }
        },
        required: ['weird', 'alsoWeird']
      }
    })
  )

  assertNoResultErrors(manifest)
  assertEquals(
    artifacts['com/example/models/Holder.generated.kt'],
    'package com.example.models\n' +
      '\n' +
      'data class Holder(\n' +
      '    val weird: String,\n' +
      '    val alsoWeird: String\n' +
      ')\n'
  )
})

Deno.test('additionalProperties of `true` and of `{}` give the same output, alone and beside properties', () => {
  const toOpen = (additionalProperties: true | Record<string, never>) => {
    const { artifacts } = generate({
      openapi: '3.1.0',
      info: { title: 'Open objects', version: '0.0.1' },
      paths: {},
      components: {
        schemas: {
          Labels: { type: 'object', additionalProperties },
          Cake: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties },
          Holder: { type: 'object', properties: { labels: { $ref: '#/components/schemas/Labels' } } },
        },
      },
    })

    return artifacts
  }

  const open = toOpen(true)

  assertStringIncludes(open['com/example/models/Labels.generated.kt'], 'typealias Labels = Map<String, Any?>')
  assertStringIncludes(open['com/example/models/Cake.generated.kt'], 'val additionalProperties: MutableMap<String, Any?> = mutableMapOf()')
  assertEquals(toOpen({}), open)
})

Deno.test('deduplicate none: the second of two models with one name fails the run', () => {
  const { artifacts, manifest } = toArtifacts({
    traceId: 'kotlin-jackson-test',
    spanId: 'names',
    startAt: Date.now(),
    document: {
      type: 'oas',
      value: {
        openapi: '3.0.3',
        info: { title: 'Names', version: '1.0.0' },
        paths: {},
        components: { schemas: { pet: { type: 'string' }, Pet: { type: 'integer' } } },
      },
    },
    settings: {
      basePath: './src',
      generate: { deduplicate: 'none' },
      enrichments: { [entry.id]: { _generator: { basePackage: 'com.example' } } },
    },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: (() => ({ [entry.id]: entry })) as Parameters<
      typeof toArtifacts
    >[0]['toGeneratorConfigMap'],
  })

  assertEquals(artifacts, {})
  assertStringIncludes(
    manifest.parseIssues.find(({ type }) => type === 'RUN_FAILED')?.message ?? '',
    "Registered definition mismatch: 'Pet' in file '@/com/example/Pet.generated.kt'",
  )
})

Deno.test('a variant other than main is not supported: a model has one class', () => {
  const { artifacts, manifest } = toArtifacts({
    traceId: 'gen-kotlin-jackson-test',
    spanId: 'variants',
    document: {
      type: 'oas',
      value: toDocument({ Pet: { type: 'object', properties: { name: { type: 'string' } } } }) as never
    },
    settings: {
      basePath: '.',
      enrichments: {
        [entry.id]: {
          _generator: { basePackage: 'com.acme.pets' },
          Pet: { main: {}, short: { name: 'ShortPet' } }
        }
      }
    },
    stackTrail: new StackTrail(['gen', 'test']),
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })

  assertEquals(Object.keys(artifacts), ['com/acme/pets/Pet.generated.kt'])
  // The trap: `success` for a variant with no output.
  assertStringIncludes(JSON.stringify(manifest.results), '"main":"success","short":"notSupported"')
})
