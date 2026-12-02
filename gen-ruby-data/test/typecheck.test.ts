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
import { edgeFixture, fixture, namesFixture } from './fixtures.ts'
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
  "status" => Orders::OrderStatus::SHIPPED,
  "items" => [{ "sku" => "a", "quantity" => 2 }],
  "shippingAddress" => { "line1" => "1 Main St", "line2" => "Flat 2", "city" => "Leeds" },
  "placedAt" => "2024-01-02T03:04:05Z",
  "gift" => { "wrap" => false }
}

order = Orders::Order.from_hash(JSON.parse(JSON.generate(json)))

check(order.status, "shipped")
check(order.items, [Orders::OrderItem.new(sku: "a", quantity: 2)])
check(order.shipping_address.city, "Leeds")
check(order.billing_address, nil)
check(order.placed_at, Time.utc(2024, 1, 2, 3, 4, 5))
check(order.gift.wrap, false)
check(order.to_h, json)

tree = { "name" => "a", "children" => [{ "name" => "b", "children" => [] }] }
check(Orders::Category.from_hash(tree).to_h, tree)
check(Orders::Category.from_hash(tree).children.first, Orders::Category.new(name: "b", children: []))

team = { "members" => [{ "name" => "Ada", "team" => { "members" => [] } }] }
check(Orders::Team.from_hash(team).to_h, team)

check(Orders::Address.new(line1: "a", line2: nil, city: "b", class_: "c").to_h, { "line1" => "a", "city" => "b", "class" => "c" })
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

holder = Orders::Holder.from_hash(json)

check(holder.gone_at, nil)
check(holder.stamps, [Time.utc(2024, 1, 2, 3, 4, 5), nil])
check(holder.client, Orders::Client.new(api_url: "https://example.com"))
check(holder.to_h, json.compact)
check(Orders::Node.new(next_: nil).next_, nil)
check(Orders::Reaction.constants.map { |name| Orders::Reaction.const_get(name) }, ["+1", "-1", "", "="])
`

const EVENT_SCRIPT = `${ASSERT}
json = { "date" => "2024-01-02", "object" => "o", "+1" => 1, "-1" => 2, "_id" => "a", "id" => "b" }

event = Orders::Event.from_hash(json)

check(event.date, Date.new(2024, 1, 2))
check(event.to_h, json)
check(Orders::Pet.from_hash({ "owner" => nil }).owner, nil)
check(Orders::Message.from_hash({ "content" => { "text" => "hi" } }).content.text, "hi")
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

    assertEquals(Object.keys(artifacts).length, 6)

    assertEquals(await checkRuby({ artifacts, script: HOLDER_SCRIPT }), [])
  },
})
