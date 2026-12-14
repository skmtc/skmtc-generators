/**
 * The ground-truth gate: compile each generated file with `ruby -wc`,
 * load them all, and read and write values of the generated classes. A
 * pinned string is just as happy to pin Ruby that the interpreter
 * refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `ruby` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkRuby } from '@skmtc/test-support'
import { clashFixture, edgeFixture, fixture, namesFixture } from '@skmtc/test-support/documents/fixtures.ruby-data'
import { generate } from './generate.ts'

/**
 * A run's artifacts with the hand-written `OMIT` beside them, as a
 * project has them: `base-files/omit.rb` in the folder of the module,
 * with the name of the module.
 */
const withOmit = async (
  artifacts: Record<string, string>,
): Promise<Record<string, string>> => {
  const omit = await Deno.readTextFile(
    new URL('../base-files/omit.rb', import.meta.url),
  )

  return {
    ...artifacts,
    'orders/omit.rb': omit.replace(/^module Api$/m, 'module Orders'),
  }
}

/** Each form whose JSON must be the same after it is read and written. */
const roundTripFixture = {
  openapi: '3.0.3',
  info: { title: 'Round trip fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Cat: {
        type: 'object',
        required: ['kind'],
        // A plain string, as most documents have it: the mapping alone
        // picks the member.
        properties: { kind: { type: 'string' } },
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string' } },
      },
      Record: {
        type: 'object',
        required: ['id', 'cats'],
        properties: {
          id: { type: 'string' },
          at: { type: 'string', format: 'date-time' },
          note: { type: 'string', nullable: true },
          seenAt: { type: 'string', format: 'date-time', nullable: true },
          cats: { type: 'array', items: { $ref: '#/components/schemas/Cat' } },
          pet: {
            oneOf: [
              { $ref: '#/components/schemas/Cat' },
              { $ref: '#/components/schemas/Dog' },
            ],
            discriminator: {
              propertyName: 'kind',
              mapping: {
                cat: '#/components/schemas/Cat',
                dog: '#/components/schemas/Dog',
              },
            },
          },
        },
        additionalProperties: { type: 'integer' },
      },
      Shelter: {
        type: 'object',
        properties: { name: { type: 'string' } },
        additionalProperties: { $ref: '#/components/schemas/Cat' },
      },
    },
  },
}

const ROUND_TRIP_SCRIPT = `def check(actual, expected)
  raise "expected #{expected.inspect}, got #{actual.inspect}" unless actual == expected
end

Record = Orders::Models::Record
Cat = Orders::Models::Cat

# A fraction of a second is the same instant after a round trip.
json = { "id" => "a", "cats" => [], "at" => "2026-12-02T10:00:00.123456Z" }
record = Record.from_hash(json)

check(record.at.usec, 123456)
check(record.as_json, json)
check(record.note.inspect, "OMIT")
check(Record.from_hash({ "id" => "a", "cats" => [], "at" => "2026-12-02T10:00:00.123Z" }).as_json["at"], "2026-12-02T10:00:00.123000Z")

# The keys that are not a property stay, and a property replaces a key of its name.
extra = Record.from_hash({ "id" => "a", "cats" => [], "extra" => 1 })

check(extra.additional_properties, { "extra" => 1 })
check(extra.as_json, { "extra" => 1, "id" => "a", "cats" => [] })
check(Record.new(id: "a", cats: [], additional_properties: { "id" => "x", "n" => 2 }).as_json, { "id" => "a", "n" => 2, "cats" => [] })

shelter = Orders::Models::Shelter.from_hash({ "name" => "s", "tom" => { "kind" => "cat" } })

check(shelter.additional_properties, { "tom" => Cat.new(kind: "cat") })
check(shelter.as_json, { "tom" => { "kind" => "cat" }, "name" => "s" })

# A member that can be absent and can be null: left out, or sent as null.
check(Record.new(id: "a", cats: []).as_json, { "id" => "a", "cats" => [] })
check(Record.new(id: "a", cats: [], note: nil, seen_at: nil).as_json, { "id" => "a", "cats" => [], "note" => nil, "seenAt" => nil })
check(Record.new(id: "a", cats: [], note: "n", seen_at: Time.utc(2026, 1, 2, 3, 4, 5)).as_json, { "id" => "a", "cats" => [], "note" => "n", "seenAt" => "2026-01-02T03:04:05.000000Z" })
check(JSON.generate(Record.new(id: "a", cats: [], note: nil)), '{"id":"a","cats":[],"note":null}')

# A key that is absent stays absent, and a null stays null: a model read from
# a GET can be sent back in a PATCH and clears nothing.
check(Record.from_hash({ "id" => "a", "cats" => [], "note" => nil }).as_json, { "id" => "a", "cats" => [], "note" => nil })
check(Record.from_hash({ "id" => "a", "cats" => [], "seenAt" => "2026-01-02T03:04:05Z" }).as_json, { "id" => "a", "cats" => [], "seenAt" => "2026-01-02T03:04:05.000000Z" })

# A required array that the server sends as null is the empty array.
check(Record.from_hash({ "id" => "a", "cats" => nil }).cats, [])

# A union with a discriminator is the class of its member. A value that the mapping does not have stays the hash.
check(Record.from_hash({ "id" => "a", "cats" => [], "pet" => { "kind" => "dog" } }).pet, Orders::Models::Dog.new(kind: "dog"))
check(Record.from_hash({ "id" => "a", "cats" => [], "pet" => { "kind" => "dog" } }).as_json["pet"], { "kind" => "dog" })
check(Record.from_hash({ "id" => "a", "cats" => [], "pet" => { "kind" => "fox" } }).pet, { "kind" => "fox" })
check(Record.from_hash({ "id" => "a", "cats" => [], "pet" => { "kind" => "fox" } }).as_json["pet"], { "kind" => "fox" })
check(Record.from_hash({ "id" => "a", "cats" => [] }).pet, nil)
`

/** Fails with a message when a value that the script made is not the expected one. */
const ASSERT = `def check(actual, expected)
  raise "expected #{expected.inspect}, got #{actual.inspect}" unless actual == expected
end
`

/** A value read from JSON, written back to the same JSON, with each kind of member. */
const ORDER_SCRIPT = `${ASSERT}
json = {
  "id" => "o-1",
  "status" => Orders::Models::OrderStatus::SHIPPED,
  "items" => [{ "sku" => "a", "quantity" => 2 }],
  "shippingAddress" => { "line1" => "1 Main St", "line2" => "Flat 2", "city" => "Leeds" },
  "placedAt" => "2024-01-02T03:04:05Z",
  "gift" => { "wrap" => false }
}

order = Orders::Models::Order.from_hash(JSON.parse(JSON.generate(json)))

check(order.status, "shipped")
check(order.items, [Orders::Models::OrderItem.new(sku: "a", quantity: 2)])
check(order.shipping_address.city, "Leeds")
check(order.billing_address, nil)
check(order.placed_at, Time.utc(2024, 1, 2, 3, 4, 5))
check(order.gift.wrap, false)

# A time is written with six digits of a second: the same instant. A member
# that can be absent and can be null stays absent when its key is absent.
written = json.merge("placedAt" => "2024-01-02T03:04:05.000000Z")

check(order.as_json, written)

tree = { "name" => "a", "children" => [{ "name" => "b", "children" => [] }] }
check(Orders::Models::Category.from_hash(tree).as_json, tree)
check(Orders::Models::Category.from_hash(tree).children.first, Orders::Models::Category.new(name: "b", children: []))

team = { "members" => [{ "name" => "Ada", "team" => { "members" => [] } }] }
check(Orders::Models::Team.from_hash(team).as_json, team)

# A member that the document requires is sent when it is nil. Any other is left out.
check(Orders::Models::Address.new(line1: "a", line2: nil, city: "b").as_json, { "line1" => "a", "line2" => nil, "city" => "b" })
check(Orders::Models::Address.new(line1: "a", line2: nil, city: "b", class_: "c").as_json["class"], "c")

# Data#to_h stays as Ruby has it, and JSON.generate writes the JSON object.
check(order.gift.class, Orders::Models::OrderPropertiesGift)
check(Orders::Models::OrderPropertiesGift.new(**order.gift.to_h), order.gift)
check(JSON.parse(JSON.generate(order)), written)
check(JSON.parse(JSON.generate({ "orders" => [order.gift] })), { "orders" => [{ "wrap" => false }] })
check(Orders::Models::OrderStatus::ALL, ["pending", "shipped", "delivered"])
check(Orders::Models::OrderStatus::ALL.frozen?, true)
`

const HOLDER_SCRIPT = `${ASSERT}
json = {
  "at" => "2024-01-02T03:04:05Z",
  "goneAt" => nil,
  "seenAt" => "2024-01-02T03:04:05Z",
  "stamps" => ["2024-01-02T03:04:05Z", nil],
  "tags" => ["a"],
  "client" => { "apiUrl" => "https://example.com" },
  "anything" => { "a" => [1] }
}

holder = Orders::Models::Holder.from_hash(json)

check(holder.gone_at, nil)
check(holder.stamps, [Time.utc(2024, 1, 2, 3, 4, 5), nil])
check(holder.client, Orders::Models::Client.new(api_url: "https://example.com"))
check(holder.as_json, json.merge("at" => "2024-01-02T03:04:05.000000Z", "seenAt" => "2024-01-02T03:04:05.000000Z", "stamps" => ["2024-01-02T03:04:05.000000Z", nil]))
check(Orders::Models::Node.new(next_: nil).next_, nil)
check(Orders::Models::Reaction::ALL, ["+1", "-1", "", "="])
`

const EVENT_SCRIPT = `${ASSERT}
json = { "date" => "2024-01-02", "object" => "o", "+1" => 1, "-1" => 2, "_id" => "a", "id" => "b" }

event = Orders::Models::Event.from_hash(json)

check(event.date, Date.new(2024, 1, 2))
check(event.as_json, json)
check(Orders::Models::Pet.from_hash({ "owner" => nil }).owner, nil)
check(Orders::Models::Message.from_hash({ "content" => { "text" => "hi" } }).content.text, "hi")
`

/** Models with the names of Ruby's own classes, and classes that a class holds. */
const CLASH_SCRIPT = `${ASSERT}
json = {
  "amount" => { "value" => 1.5, "unit" => { "code" => "EUR" } },
  "total" => { "cents" => 150 },
  "legs" => [{ "hop" => "a" }],
  "returnLegs" => [{ "hop" => "b" }],
  "at" => "2024-01-02T03:04:05Z",
  "on" => "2024-01-02",
  "data" => { "id" => "d" },
  "time" => { "zone" => "UTC" },
  "date" => { "day" => 2 },
  "file" => { "path" => "/a" },
  "error" => { "message" => "no" },
  "service" => { "name" => "s" },
  "client" => { "name" => "c" }
}

transfer = Orders::Models::Transfer.from_hash(json)

check(transfer.amount, Orders::Models::TransferPropertiesAmount.new(value: 1.5, unit: Orders::Models::TransferPropertiesAmountPropertiesUnit.new(code: "EUR")))
check(transfer.total, Orders::Models::TransferAmount.new(cents: 150))
check(transfer.legs, [Orders::Models::LegsItems.new(hop: "a")])
check(transfer.at, ::Time.utc(2024, 1, 2, 3, 4, 5))
check(transfer.on, ::Date.new(2024, 1, 2))
check(transfer.data, Orders::Models::Data.new(id: "d"))
check(transfer.time.zone, "UTC")
check(transfer.file.path, "/a")
check(transfer.error, Orders::Models::Error.new(message: "no"))
check(transfer.as_json, json.merge("at" => "2024-01-02T03:04:05.000000Z"))
`

Deno.test({
  name:
    'typecheck - the models of the fixture compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(fixture)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 11)

    assertEquals(
      await checkRuby({
        artifacts: await withOmit(artifacts),
        script: ORDER_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 9)

    assertEquals(
      await checkRuby({
        artifacts: await withOmit(artifacts),
        script: EVENT_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - each kind of model compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(
      await checkRuby({
        artifacts: await withOmit(artifacts),
        script: HOLDER_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - models with the names of Ruby classes compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(clashFixture)

    assertEquals(Object.keys(artifacts).length, 13)

    assertEquals(
      await checkRuby({
        artifacts: await withOmit(artifacts),
        script: CLASH_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - a fraction of a second, the other keys, null and a union are the same after a round trip',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(roundTripFixture)

    assertEquals(Object.keys(artifacts).length, 5)

    assertEquals(
      await checkRuby({
        artifacts: await withOmit(artifacts),
        script: ROUND_TRIP_SCRIPT,
      }),
      [],
    )
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows passes the same check.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 26)

    assertEquals(await checkRuby({ artifacts: await withOmit(artifacts) }), [])
  },
})
