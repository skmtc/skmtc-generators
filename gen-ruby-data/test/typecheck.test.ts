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
import { checkRuby } from '@skmtc/test-support'
import { clashFixture, edgeFixture, fixture, namesFixture } from './fixtures.ts'
import { generate } from './generate.ts'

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
check(order.as_json, json)

tree = { "name" => "a", "children" => [{ "name" => "b", "children" => [] }] }
check(Orders::Models::Category.from_hash(tree).as_json, tree)
check(Orders::Models::Category.from_hash(tree).children.first, Orders::Models::Category.new(name: "b", children: []))

team = { "members" => [{ "name" => "Ada", "team" => { "members" => [] } }] }
check(Orders::Models::Team.from_hash(team).as_json, team)

# A member that the document requires is sent when it is nil. Any other is left out.
check(Orders::Models::Address.new(line1: "a", line2: nil, city: "b").as_json, { "line1" => "a", "line2" => nil, "city" => "b" })
check(Orders::Models::Address.new(line1: "a", line2: nil, city: "b", class_: "c").as_json["class"], "c")

# Data#to_h stays as Ruby has it, and JSON.generate writes the JSON object.
check(order.gift.class, Orders::Models::Order::Gift)
check(Orders::Models::Order::Gift.new(**order.gift.to_h), order.gift)
check(JSON.parse(JSON.generate(order)), json)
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
check(holder.as_json, json)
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

check(transfer.amount, Orders::Models::Transfer::Amount.new(value: 1.5, unit: Orders::Models::Transfer::Amount::Unit.new(code: "EUR")))
check(transfer.total, Orders::Models::TransferAmount.new(cents: 150))
check(transfer.legs, [Orders::Models::Transfer::LegsItem.new(hop: "a")])
check(transfer.at, ::Time.utc(2024, 1, 2, 3, 4, 5))
check(transfer.on, ::Date.new(2024, 1, 2))
check(transfer.data, Orders::Models::Data.new(id: "d"))
check(transfer.time.zone, "UTC")
check(transfer.file.path, "/a")
check(transfer.error, Orders::Models::Error.new(message: "no"))
check(transfer.as_json, json)
`

Deno.test({
  name:
    'typecheck - the models of the fixture compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(fixture)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 10)

    assertEquals(await checkRuby({ artifacts, script: ORDER_SCRIPT }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkRuby({ artifacts, script: EVENT_SCRIPT }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of model compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(await checkRuby({ artifacts, script: HOLDER_SCRIPT }), [])
  },
})

Deno.test({
  name:
    'typecheck - models with the names of Ruby classes compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = await generate(clashFixture)

    assertEquals(Object.keys(artifacts).length, 10)

    assertEquals(await checkRuby({ artifacts, script: CLASH_SCRIPT }), [])
  },
})
