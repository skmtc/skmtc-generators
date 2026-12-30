/**
 * The ground-truth gate: compile the generated SDK with `erlc`, beside
 * the hand-written client of `base-files`, and call it against a server.
 * A pinned string is just as happy to pin Erlang that the compiler
 * refuses, or a request that no server reads.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `erlc` and `erl` (OTP 27 or
 * later) on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkErlang } from '@skmtc/test-support'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore.erlang-httpc'

/** A hand-written file of this package, as text. */
const read = (path: string): Promise<string> =>
  Deno.readTextFile(new URL(path, import.meta.url))

/**
 * Each function of the SDK, called against `fake_server`, which gives the
 * request that it got. `=` fails when the two sides differ, so each line
 * is a check.
 */
const SDK_CALLS = `
{ok, _} = application:ensure_all_started(inets),

{{ok, [#{id := 1, name := <<"Rex">>, status := sold}]}, Listed} =
    fake_server:call(200, <<"[{\\"id\\":1,\\"name\\":\\"Rex\\",\\"status\\":\\"sold\\",\\"more\\":1}]">>, fun(Client) ->
        pets_api:get_api_pets(Client, #{limit => 2, status => sold, tags => [<<"a">>, <<"b c">>], 'X-Request-Id' => <<"r1">>})
    end),
#{method := <<"GET">>, path := <<"/api/pets?limit=2&status=sold&tags=a&tags=b+c">>, body := <<>>} = Listed,
#{headers := #{<<"x-request-id">> := <<"r1">>, <<"authorization">> := <<"Bearer t">>}} = Listed,

{{ok, []}, #{path := <<"/api/pets">>, headers := NoHeaders}} =
    fake_server:call(200, <<"[]">>, fun(Client) -> pets_api:get_api_pets(Client) end),
false = maps:is_key(<<"x-request-id">>, NoHeaders),

{{ok, #{id := 2, name := <<"Bo">>}}, Created} =
    fake_server:call(201, <<"{\\"id\\":2,\\"name\\":\\"Bo\\"}">>, fun(Client) ->
        pets_api:create_api_pets(Client, #{name => <<"Bo">>, status => available})
    end),
#{method := <<"POST">>, path := <<"/api/pets">>, headers := #{<<"content-type">> := <<"application/json">>}} = Created,
#{<<"name">> := <<"Bo">>, <<"status">> := <<"available">>} = json:decode(maps:get(body, Created)),

{{ok, #{id := 2}}, Patched} =
    fake_server:call(200, <<"{\\"id\\":2,\\"name\\":\\"Bo\\"}">>, fun(Client) ->
        pets_api:patch_api_pets_pet_id(Client, 2, #{name => <<"Bo">>}, #{'dry-run' => true})
    end),
#{method := <<"PATCH">>, path := <<"/api/pets/2?dry-run=true">>, body := <<"{\\"name\\":\\"Bo\\"}">>} = Patched,
#{headers := #{<<"content-type">> := <<"application/merge-patch+json">>}} = Patched,

{{ok, #{id := 2}}, #{path := <<"/api/pets/2">>}} =
    fake_server:call(200, <<"{\\"id\\":2,\\"name\\":\\"Bo\\"}">>, fun(Client) ->
        pets_api:patch_api_pets_pet_id(Client, 2, #{name => <<"Bo">>})
    end),

{ok, #{method := <<"DELETE">>, path := <<"/api/pets/2">>}} =
    fake_server:call(204, <<>>, fun(Client) -> pets_api:delete_api_pets_pet_id(Client, 2) end),

{{ok, #{id := 2}}, #{path := <<"/api/pets/2/checkups/a%2Fb%20c?format=short">>}} =
    fake_server:call(200, <<"{\\"id\\":2,\\"name\\":\\"Bo\\"}">>, fun(Client) ->
        pets_api:get_api_pets_pet_id_checkups_checkup_id(Client, 2, <<"a/b c">>, #{format => <<"short">>})
    end),

{ok, _} =
    fake_server:call(202, <<>>, fun(Client) ->
        pets_api:get_api_pets_pet_id_checkups_checkup_id(Client, 2, <<"c1">>, #{format => <<"short">>})
    end),

{{ok, #{total := 3, byStatus := #{<<"sold">> := 1}}}, #{path := <<"/api/store/inventory">>}} =
    fake_server:call(200, <<"{\\"total\\":3,\\"byStatus\\":{\\"sold\\":1}}">>, fun(Client) ->
        store_api:get_api_store_inventory(Client)
    end),

{{error, {invalid_response, <<"{}">>}}, _} =
    fake_server:call(200, <<"{}">>, fun(Client) -> store_api:get_api_store_inventory(Client) end),

{{ok, #{<<"total">> := 3}}, #{path := <<"/api/store/report">>}} =
    fake_server:call(200, <<"{\\"total\\":3}">>, fun(Client) -> store_api:get_api_store_report(Client) end),

{ok, #{path := <<"/api/health">>}} =
    fake_server:call(204, <<>>, fun(Client) -> default_api:get_api_health(Client) end),

{{error, {http_error, 404, #{code := 404, message := <<"none">>}}}, #{path := <<"/api/pets/9">>}} =
    fake_server:call(404, <<"{\\"code\\":404,\\"message\\":\\"none\\"}">>, fun(Client) ->
        pets_api:get_api_pets_pet_id(Client, 9)
    end),

{{error, {http_error, 502, #{<<"message">> := <<"none">>}}}, _} =
    fake_server:call(502, <<"{\\"message\\":\\"none\\"}">>, fun(Client) -> pets_api:get_api_pets_pet_id(Client, 9) end),

{{error, {http_error, 503, <<"down">>}}, _} =
    fake_server:call(503, <<"down">>, fun(Client) -> pets_api:get_api_pets_pet_id(Client, 9) end),

{{error, {http_error, 404, #{reason := <<"gone">>}}}, _} =
    fake_server:call(404, <<"{\\"reason\\":\\"gone\\"}">>, fun(Client) -> pets_api:delete_api_pets_pet_id(Client, 9) end),

{{error, {http_error, 404, #{<<"message">> := <<"none">>}}}, _} =
    fake_server:call(404, <<"{\\"message\\":\\"none\\"}">>, fun(Client) -> pets_api:create_api_pets(Client, #{name => <<"Bo">>}) end),

{{error, {http_error, 500, <<>>}}, _} =
    fake_server:call(500, <<>>, fun(Client) -> pets_api:delete_api_pets_pet_id(Client, 9) end),

{{error, {invalid_json, <<"not JSON">>}}, _} =
    fake_server:call(200, <<"not JSON">>, fun(Client) -> pets_api:get_api_pets_pet_id(Client, 9) end),

{{error, {invalid_response, <<"[1]">>}}, _} =
    fake_server:call(200, <<"[1]">>, fun(Client) -> pets_api:get_api_pets_pet_id(Client, 9) end),

{{error, {invalid_response, <<"{}">>}}, _} =
    fake_server:call(200, <<"{}">>, fun(Client) -> pets_api:get_api_pets_pet_id(Client, 9) end),

{{ok, #{status := <<"brand_new">>}}, _} =
    fake_server:call(200, <<"{\\"id\\":1,\\"name\\":\\"Rex\\",\\"status\\":\\"brand_new\\"}">>, fun(Client) ->
        pets_api:get_api_pets_pet_id(Client, 9)
    end),

ok = try pets_api:get_api_pets(api_client:new(<<"http://localhost:1">>), #{limit => #{a => 1}}) of
    _ -> sent
catch
    error:{unsupported_parameter, #{a := 1}} -> ok
end,

{error, {transport_error, _}} =
    pets_api:get_api_pets_pet_id(api_client:new(<<"http://localhost:1">>), 9)
`

Deno.test({
  name: 'typecheck - the SDK of the pet store compiles, and sends each request',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // A failed run renders no files, and nothing then fails the check.
    // The parser makes five inline schemas components, each a model.
    assertEquals(Object.keys(artifacts).length, 12)

    assertEquals(
      await checkErlang({
        artifacts: {
          ...artifacts,
          'petstore/src/api_client.erl': await read(
            '../base-files/api_client.erl',
          ),
          'petstore/test/fake_server.erl': await read('./fake_server.erl'),
        },
        evaluate: SDK_CALLS,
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
    assertEquals(Object.keys(artifacts).length, 33)

    assertEquals(await checkErlang({
      artifacts: {
        ...artifacts,
        'petstore/src/api_client.erl': await read('../base-files/api_client.erl'),
      },
    }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one function name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toPath = (...names: string[]) => ({
      get: {
        tags: ['things'],
        parameters: names.map((name) => ({
          name,
          in: 'path',
          required: true,
          schema: { type: 'string' },
        })),
        responses: { '204': { description: 'done' } },
      },
    })

    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: {
        '/orders': toPath(),
        '/orders.': toPath(),
        '/pets/{pet_id}': toPath('pet_id'),
        '/pets/{petID}': toPath('petID'),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), ['petstore/src/things_api.erl'])

    assertEquals(await checkErlang({
      artifacts: {
        ...artifacts,
        'petstore/src/api_client.erl': await read('../base-files/api_client.erl'),
      },
    }), [])
  },
})
