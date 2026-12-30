/**
 * Engine gate: each document runs through the real pipeline.
 *
 * The plain parts of OpenAPI come from Cake Shop Main, and a part that Main
 * does not have comes from one pattern of Cake Shop Names (both in
 * `@skmtc/cake-shop`). What only this generator must handle is in
 * `fixtures.go-json` of the test documents.
 *
 * `test/typecheck.test.ts` compiles this same output with `go vet`.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals, assertStringIncludes } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { GenerateContext } from '@skmtc/core/GenerateContext'
import { OasDocument } from '@skmtc/core/OasDocument'
import { OasObject } from '@skmtc/core/OasObject'
import * as log from '@std/log/logger'
import goJsonEntry, { toGoJsonType } from './mod.ts'
import { edgeFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.go-json'
import { assertNoResultErrors, toModelPatternDocument } from '@skmtc/test-support'
import { generate } from './test/generate.ts'
import { fillers } from '@skmtc/core/testing'

const intersectionFixture = {
  openapi: '3.0.3',
  info: { title: 'Intersection fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Version: {
        type: 'object',
        properties: {
          previous: {
            allOf: [
              { $ref: '#/components/schemas/Version' },
              { type: 'object', properties: { note: { type: 'string' } } },
            ],
          },
        },
      },
    },
  },
}

// `test/cakeShop.test.ts` pins each file of the output for Cake Shop Main.
// The tests here name what one part of that output must show.

Deno.test('an inline object is a struct in a file of its own', () => {
  const { artifacts, manifest } = generate()

  assertNoResultErrors(manifest)

  // The parser gives the property `address` of `Shipping` as the component
  // `Shipping_properties_address`.
  assertStringIncludes(
    artifacts['orders/shipping_properties_address.generated.go'],
    `type ShippingPropertiesAddress struct {
	Line1 string \`json:"line1"\`
	Line2 *string \`json:"line2,omitzero"\`
`,
  )
})

Deno.test('an enum is a type with a constant for each value', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['orders/order_status.generated.go'],
    `type OrderStatus string

// The values of OrderStatus.
const (
	OrderStatusPlaced OrderStatus = "placed"
	OrderStatusBaking OrderStatus = "baking"
	OrderStatusReady OrderStatus = "ready"
	OrderStatusDelivered OrderStatus = "delivered"
	OrderStatusCancelled OrderStatus = "cancelled"
)
`,
  )
})

Deno.test('a required value that can be null is a pointer with no omitzero', () => {
  const { artifacts } = generate(toModelPatternDocument('required-nullable-property'))

  // A nil pointer is then written as `null`, and not left out.
  assertStringIncludes(artifacts['orders/batch.generated.go'], 'Note *string `json:"note"`')
})

Deno.test('a struct holds a model of its own cycle through a pointer', () => {
  const { artifacts } = generate()

  // The trap: `type Category struct { Parent Category }` does not compile.
  assertStringIncludes(
    artifacts['orders/category.generated.go'],
    'Children []*Category `json:"children,omitzero"`',
  )

  const cycle = generate(toModelPatternDocument('two-objects-that-hold-each-other')).artifacts

  assertStringIncludes(cycle['orders/bakery.generated.go'], 'Owner *BakeryOwner `json:"owner,omitzero"`')
  assertStringIncludes(cycle['orders/bakery_owner.generated.go'], 'Bakery *Bakery `json:"bakery,omitzero"`')
})

Deno.test('a map is an alias of a Go map, and a union is an alias of json.RawMessage', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['orders/cake_properties_nutrition.generated.go'],
    'type CakePropertiesNutrition = map[string]float64',
  )
  assertStringIncludes(
    artifacts['orders/decoration.generated.go'],
    'type Decoration = json.RawMessage',
  )
})

Deno.test('a struct with additionalProperties keeps its declared properties', () => {
  const { artifacts } = generate(toModelPatternDocument('properties-and-additional-properties'))

  assertStringIncludes(
    artifacts['orders/toppings.generated.go'],
    `type Toppings struct {
	Base string \`json:"base"\`
	Count *int64 \`json:"count,omitzero"\`
}
`,
  )
})

Deno.test('two keys that give one Go name get two fields', () => {
  const { artifacts } = generate(edgeFixture)

  assertStringIncludes(
    artifacts['orders/event.generated.go'],
    `	X1 *int64 \`json:"+1,omitzero"\`
	X12 *int64 \`json:"-1,omitzero"\`
	ID *string \`json:"_id,omitzero"\`
	ID2 *string \`json:"id,omitzero"\`
`,
  )
})

Deno.test('a readOnly or writeOnly property is never required', () => {
  const { artifacts } = generate(edgeFixture)

  // One struct serves the request and the response.
  assertStringIncludes(
    artifacts['orders/user.generated.go'],
    `	ID *string \`json:"id,omitzero"\`
	Name string \`json:"name"\`
	Password *string \`json:"password,omitzero"\`
`,
  )
})

Deno.test('a reference to a component that says nullable is a pointer', () => {
  const { artifacts } = generate(edgeFixture)

  assertStringIncludes(
    artifacts['orders/pet.generated.go'],
    'Owner *Owner `json:"owner"`',
  )
})

Deno.test('a model named as the hand-written client names a type gets a suffix', () => {
  const { artifacts } = generate(namesFixture)

  assertStringIncludes(
    artifacts['orders/response_model.generated.go'],
    'type ResponseModel struct {',
  )
  assertStringIncludes(
    artifacts['orders/client_model.generated.go'],
    `type ClientModel struct {
	APIURL *string \`json:"apiUrl,omitzero"\`
}
`,
  )
})

Deno.test('the kind of a declaration follows the Go type of the schema', () => {
  const { artifacts } = generate(namesFixture)

  // An alias keeps the methods that write the JSON of time.Time.
  assertStringIncludes(
    artifacts['orders/timestamp.generated.go'],
    'type Timestamp = time.Time',
  )
  assertStringIncludes(artifacts['orders/blob.generated.go'], 'type Blob = []byte')
  assertStringIncludes(artifacts['orders/count.generated.go'], 'type Count int32')
  assertStringIncludes(artifacts['orders/tags.generated.go'], 'type Tags = []string')
  assertStringIncludes(artifacts['orders/anything.generated.go'], 'type Anything = any')
  // The parser reads a component that is a $ref as a copy of its target.
  assertStringIncludes(artifacts['orders/animal.generated.go'], 'type Animal struct {')
  // A $ref to a component that is a $ref is a type made from the target of both.
  assertStringIncludes(artifacts['orders/creature.generated.go'], 'type Creature ClientModel')
})

Deno.test('a reference to an alias of a type that can be nil is never a pointer', () => {
  const { artifacts } = generate(namesFixture)

  // A nil slice and a nil interface are the absent values. A time has
  // none: the zero time is written as the year 1, so it is a pointer.
  assertStringIncludes(
    artifacts['orders/holder.generated.go'],
    `type Holder struct {
	At Timestamp \`json:"at"\`
	MaybeAt *Timestamp \`json:"maybeAt,omitzero"\`
	GoneAt *Timestamp \`json:"goneAt"\`
	SeenAt *time.Time \`json:"seenAt"\`
	Stamps []*time.Time \`json:"stamps,omitzero"\`
	Tags Tags \`json:"tags"\`
	MaybeTags Tags \`json:"maybeTags,omitzero"\`
	Count *Count \`json:"count,omitzero"\`
	Client ClientModel \`json:"client"\`
	Animal *Animal \`json:"animal,omitzero"\`
	Anything Anything \`json:"anything,omitzero"\`
	Ratio *float32 \`json:"ratio,omitzero"\`
}
`,
  )
})

Deno.test('an enum leaves out null, and no constant has the name of another or of the type', () => {
  const { artifacts } = generate(namesFixture)

  assertStringIncludes(
    artifacts['orders/reaction.generated.go'],
    `const (
	Reaction1 Reaction = "+1"
	Reaction12 Reaction = "-1"
	Reaction2 Reaction = ""
	Reaction3 Reaction = "="
)
`,
  )
})

Deno.test('an allOf that keeps a $ref fails the run, and names the setting', () => {
  const { manifest } = generate(intersectionFixture)

  assertStringIncludes(
    JSON.stringify(manifest),
    'Set settings.parse.intersections to \\"merge\\"',
  )
})

Deno.test('an object that another generator gives with no $ref is a struct in place, and a pointer where it can be absent', () => {
  const context = new GenerateContext({
    document: { type: 'oas', value: new OasDocument() },
    settings: undefined,
    logger: new log.Logger('test', 'ERROR'),
    captureCurrentResult: () => {},
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ [goJsonEntry.id]: goJsonEntry }),
  })

  const destinationPath = normalizeWorkspacePath('@/orders/holder.generated.go')

  // The parser gives no such schema where a type is written: each object of
  // a document is a component.
  const toObject = (nullable: boolean) =>
    new OasObject({
      ...fillers.OasObject,
      nullable,
      properties: { wrap: new CustomValue({ context, value: 'bool' }) },
      required: ['wrap'],
    })

  const toType = (nullable: boolean, required: boolean) =>
    `${toGoJsonType({ context, destinationPath, schema: toObject(nullable), required })}`

  const struct = 'struct {\n\tWrap bool `json:"wrap"`\n}'

  // The trap: the zero value of a struct is a value, so `null` and an
  // absent value need a pointer.
  assertEquals(
    [toType(false, true), toType(true, true), toType(false, false)],
    [struct, `*${struct}`, `*${struct}`],
  )
  assertEquals(
    `${toGoJsonType({ context, destinationPath, schema: new OasObject({ ...fillers.OasObject }), required: false })}`,
    'map[string]any',
  )
})

Deno.test('a required reference to the struct that holds it is a pointer', () => {
  const { artifacts } = generate(namesFixture)

  // The trap: `type Node struct { Next Node }` does not compile.
  assertStringIncludes(
    artifacts['orders/node.generated.go'],
    'Next *Node `json:"next"`',
  )
})

Deno.test('a property name that encoding/json does not read stops the run', () => {
  // The trap: Go would use the name of the field as the JSON name, with no error.
  const { manifest } = generate({
    openapi: '3.0.3',
    info: { title: 'Names', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Reading: { type: 'object', properties: { 'temp\u00B0C': { type: 'number' } } },
      },
    },
  })

  const report = JSON.stringify(manifest)

  assertStringIncludes(report, '#/components/schemas/Reading has the property')
  assertStringIncludes(report, 'encoding/json cannot read from a struct tag')
})

/** An object with each form of `additionalProperties`, with no property and with one. */
const mapFixture = {
  openapi: '3.1.0',
  info: { title: 'Map fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Absent: { type: 'object' },
      Closed: { type: 'object', additionalProperties: false },
      Open: { type: 'object', additionalProperties: true },
      Empty: { type: 'object', additionalProperties: {} },
      Counts: { type: 'object', additionalProperties: { type: 'integer' } },
      ClosedFields: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties: false },
      OpenFields: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties: true },
      EmptyFields: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties: {} },
      PlainFields: { type: 'object', properties: { id: { type: 'string' } } },
    },
  },
}

Deno.test('each form of additionalProperties gives its map, and a struct has none', () => {
  const { artifacts, manifest } = generate(mapFixture)

  assertNoResultErrors(manifest)

  assertStringIncludes(artifacts['orders/absent.generated.go'], 'type Absent = map[string]any\n')
  assertStringIncludes(artifacts['orders/closed.generated.go'], 'type Closed = map[string]any\n')
  assertStringIncludes(artifacts['orders/open.generated.go'], 'type Open = map[string]any\n')
  assertStringIncludes(artifacts['orders/empty.generated.go'], 'type Empty = map[string]any\n')
  assertStringIncludes(artifacts['orders/counts.generated.go'], 'type Counts = map[string]int64\n')
  // `true` and `{}` mean the same.
  assertEquals(artifacts['orders/open_fields.generated.go'].includes('map['), false)
  assertEquals(artifacts['orders/empty_fields.generated.go'].includes('map['), false)
})
