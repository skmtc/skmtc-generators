/**
 * The ground-truth gate: compile each generated module with `erlc`, and
 * read and write JSON with the compiled modules. A pinned string is just
 * as happy to pin Erlang that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `erlc` and `erl` (OTP 27 or
 * later) on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkErlang } from '@skmtc/test-support'
import { edgeFixture } from '@skmtc/test-support/documents/fixtures.erlang-json'
import { generate } from './generate.ts'

/**
 * An order as JSON text, read and written back. `=` fails when the two
 * sides differ, so each line is a check.
 */
const ORDER_ROUND_TRIP = `
Json = <<"{\\"id\\":\\"o1\\",\\"status\\":\\"shipped\\",\\"items\\":[{\\"sku\\":\\"s\\",\\"quantity\\":2,\\"extra\\":7}],\\"notes\\":null,\\"gift\\":{\\"wrap\\":true,\\"other\\":1},\\"unknown\\":1}">>,
Order = order_model:decode(Json),
#{id := <<"o1">>, status := shipped, notes := null, gift := Gift, items := [Item]} = Order,
true = (Gift =:= #{wrap => true}),
true = (Item =:= #{sku => <<"s">>, quantity => 2, <<"extra">> => 7}),
false = maps:is_key(<<"unknown">>, Order),
Order = order_model:decode(iolist_to_binary(order_model:encode(Order))),
ok = try order_model:decode(<<"{}">>), no_error catch error:{badmatch, _} -> ok end,
ok = try order_model:decode(<<"{\\"id\\":\\"o1\\",\\"status\\":\\"shipped\\",\\"items\\":[],\\"gift\\":{}}">>), no_error catch error:{badmatch, _} -> ok end,
#{kind := cat} = animal_model:decode(<<"{\\"kind\\":\\"cat\\"}">>),
#{kind := dog} = animal_model:decode(<<"{\\"kind\\":\\"dog\\"}">>),
#{kind := <<"puppy">>} = animal_model:decode(<<"{\\"kind\\":\\"puppy\\"}">>),
ok = try animal_model:decode(<<"{\\"kind\\":\\"bird\\"}">>), no_error catch error:{case_clause, _} -> ok end,
#{animals := [#{kind := cat}], mascot := null} = shelter_model:decode(<<"{\\"animals\\":[{\\"kind\\":\\"cat\\"}],\\"mascot\\":null}">>),
#{mascot := #{kind := dog}} = shelter_model:decode(<<"{\\"mascot\\":{\\"kind\\":\\"dog\\"}}">>),
#{<<"kind">> := <<"Dog">>} = litter_model:decode(<<"{\\"kind\\":\\"Dog\\"}">>),
true = (#{} =:= closed_model:decode(<<"{}">>)),
true = (#{id => <<"s">>} =:= sealed_model:decode(<<"{\\"id\\":\\"s\\",\\"other\\":1}">>))
`

/** A nullable component, a nullable enum, a map of models, and keys that are not plain atoms. */
const EDGE_ROUND_TRIP = `
Holder = holder_model:decode(<<"{\\"owner\\":null,\\"owners\\":[{\\"name\\":\\"a\\"},null],\\"size\\":null,\\"level\\":2,\\"usersById\\":{\\"u\\":{\\"id\\":\\"1\\",\\"name\\":\\"n\\"}}}">>),
#{owner := null, owners := [#{name := <<"a">>}, null], size := null, level := 2} = Holder,
#{usersById := #{<<"u">> := #{id := <<"1">>, name := <<"n">>}}} = Holder,
ok = try holder_model:decode(<<"{\\"owner\\":null,\\"usersById\\":{\\"u\\":{\\"id\\":\\"1\\"}}}">>), no_error catch error:{badmatch, _} -> ok end,
Holder = holder_model:decode(iolist_to_binary(holder_model:encode(Holder))),
Event = event_model:decode(<<"{\\"in-progress\\":true,\\"end\\":\\"e\\",\\"名前\\":\\"n\\"}"/utf8>>),
#{'in-progress' := true, 'end' := <<"e">>, '名前' := <<"n">>} = Event,
Event = event_model:decode(iolist_to_binary(event_model:encode(Event))),
'+1' = reaction_model:decode(<<"\\"+1\\"">>),
<<"\\"+1\\"">> = iolist_to_binary(reaction_model:encode('+1')),
[[], [[]]] = tree_model:decode(<<"[[],[[]]]">>),
yes = answer_model:decode(<<"\\"yes\\"">>),
<<"true">> = answer_model:decode(<<"\\"true\\"">>),
<<"\\"true\\"">> = iolist_to_binary(answer_model:encode(<<"true">>)),
<<"brand_new">> = answer_model:decode(<<"\\"brand_new\\"">>),
<<"brand_new">> = reaction_model:decode(<<"\\"brand_new\\"">>),
null = reaction_model:decode(<<"null">>)
`

Deno.test({
  name:
    'typecheck - the models of the fixture compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    // The parser makes four inline schemas components, each a module.
    assertEquals(Object.keys(artifacts).length, 22)

    assertEquals(
      await checkErlang({ artifacts, evaluate: ORDER_ROUND_TRIP }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - the models of the edge fixture compile, and read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    // The parser makes nine inline schemas components, each a module.
    assertEquals(Object.keys(artifacts).length, 28)

    assertEquals(
      await checkErlang({ artifacts, evaluate: EDGE_ROUND_TRIP }),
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
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkErlang({ artifacts }), [])
  },
})
