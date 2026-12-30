/**
 * The ground-truth gate: compile each generated file and the hand-written
 * client with `ruby -wc`, load them all, and call the pet store SDK and
 * the wire SDK against a fake server. A pinned string is just as happy to
 * pin Ruby that the interpreter refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `ruby` on the PATH with the
 * gem of Faraday 2.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkRuby } from '@skmtc/test-support'
import { clash } from '@skmtc/test-support/documents/clash.ruby-faraday'
import { edge } from '@skmtc/test-support/documents/edge'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'
import { wire } from '@skmtc/test-support/documents/wire.ruby-faraday'

/**
 * A run's artifacts with the hand-written client beside them, as a
 * project has them: `base-files/client.rb` in the folder of the module,
 * with the name of the module.
 */
const withClient = async (
  artifacts: Record<string, string>,
): Promise<Record<string, string>> => {
  const client = await Deno.readTextFile(
    new URL('../base-files/client.rb', import.meta.url),
  )

  const omit = await Deno.readTextFile(
    new URL('../base-files/omit.rb', import.meta.url),
  )

  return {
    ...artifacts,
    'pet_store/client.rb': client.replace(/^module Api$/m, 'module PetStore'),
    'pet_store/omit.rb': omit.replace(/^module Api$/m, 'module PetStore'),
  }
}

/**
 * A fake server: Faraday's test adapter. `seen` is the last request, and
 * `check` fails with a message when a value is not the expected one.
 */
const SETUP = `def check(actual, expected)
  raise "expected #{expected.inspect}, got #{actual.inspect}" unless actual == expected
end

stubs = Faraday::Adapter::Test::Stubs.new
seen = nil

client = PetStore::Client.new(base_url: "https://example.com/v1", token: "secret") do |faraday|
  faraday.adapter :test, stubs
end
`

const PETSTORE_SCRIPT = `${SETUP}
rex = { "id" => 7, "name" => "Rex", "status" => "sold", "bornAt" => "2024-01-02T03:04:05Z" }

stubs.get("/v1/pets") { |env| seen = env; [200, {}, JSON.generate([rex])] }
stubs.post("/v1/pets") { |env| seen = env; [201, {}, JSON.generate(rex)] }
stubs.get("/v1/pets/7") { |env| seen = env; [200, {}, JSON.generate(rex)] }
stubs.delete("/v1/pets/7") { |env| seen = env; [204, {}, ""] }
stubs.get("/v1/pets/8") { |env| seen = env; [404, { "X-Trace" => "t-1" }, JSON.generate({ "message" => "No pet 8" })] }
stubs.get("/v1/pets/9") { |env| seen = env; [502, {}, "Bad gateway"] }
stubs.get("/v1/pets/10") { |env| seen = env; [418, {}, ""] }
stubs.get("/v1/pets/11") { raise Faraday::ConnectionFailed, "no route" }
stubs.get("/v1/store/inventory") { |env| seen = env; [200, {}, JSON.generate({ "total" => 3, "byStatus" => { "sold" => 1 } })] }

pets = client.pets.get_api_pets(limit: 10, status: PetStore::Models::PetStatus::SOLD, x_request_id: "r-1")

check(pets, [PetStore::Models::Pet.new(id: 7, name: "Rex", status: "sold", born_at: Time.utc(2024, 1, 2, 3, 4, 5))])
check(seen.url.to_s, "https://example.com/v1/pets?limit=10&status=sold")
check(seen.request_headers["X-Request-Id"], "r-1")
check(seen.request_headers["Authorization"], "Bearer secret")
check(seen.request_headers["Accept"], "application/json")
check(seen.request_body, nil)

client.pets.get_api_pets
check(seen.url.to_s, "https://example.com/v1/pets")
check(seen.request_headers.key?("X-Request-Id"), false)

pet = client.pets.create_api_pets(body: PetStore::Models::NewPet.new(name: "Rex", status: "sold"))

check(pet.id, 7)
check(seen.method, :post)
check(JSON.parse(seen.request_body), { "name" => "Rex", "status" => "sold" })
check(seen.request_headers["Content-Type"], "application/json")

check(client.pets.get_api_pets_pet_id(pet_id: 7).name, "Rex")
check(client.pets.delete_api_pets_pet_id(pet_id: 7), nil)
check(seen.method, :delete)

begin
  client.pets.get_api_pets_pet_id(pet_id: 8)
  raise "expected an APIError"
rescue PetStore::APIError => error
  check(error.class, PetStore::NotFoundError)
  check(error.status, 404)
  check(error.body, { "message" => "No pet 8" })
  check(error.headers["X-Trace"], "t-1")
  check(error.is_a?(PetStore::Error), true)
end

begin
  client.pets.get_api_pets_pet_id(pet_id: 9)
  raise "expected an APIError"
rescue PetStore::APIError => error
  check(error.class, PetStore::InternalServerError)
  check(error.status, 502)
  check(error.body, "Bad gateway")
end

begin
  client.pets.get_api_pets_pet_id(pet_id: 10)
  raise "expected an APIError"
rescue PetStore::APIError => error
  check(error.class, PetStore::APIError)
  check(error.status, 418)
end

begin
  client.pets.get_api_pets_pet_id(pet_id: 11)
  raise "expected an APIConnectionError"
rescue PetStore::APIConnectionError => error
  check(error.cause.class, Faraday::ConnectionFailed)
  check(error.is_a?(PetStore::Error), true)
end

# A model is read before any service is loaded, and JSON.generate writes it.
check(PetStore::Models::PetStatus::ALL.include?("sold"), true)
check(JSON.generate([PetStore::Models::NewPet.new(name: "Rex")]), '[{"name":"Rex"}]')

inventory = client.store.get_api_store_inventory

check(inventory.total, 3)
check(inventory.by_status, { "sold" => 1 })
check(client.pets.equal?(client.pets), true)
`

const WIRE_SCRIPT = `${SETUP}
at = Time.utc(2024, 5, 1, 10, 0, 0)

stubs.delete("/v1/things/a%2Fb%20c") { |env| seen = env; [204, {}, ""] }
stubs.patch("/v1/things/t-1") { |env| seen = env; [204, {}, ""] }
stubs.get("/v1/events/2024-05-01T10%3A00%3A00.000000Z/a%2Cb/7") { |env| seen = env; [200, {}, JSON.generate("2024-05-01T10:00:00Z")] }
stubs.post("/v1/bulk") { |env| seen = env; [204, {}, ""] }
stubs.put("/v1/bulk") { |env| seen = env; [204, {}, ""] }
stubs.get("/v1/num/1.5") { |env| seen = env; [204, {}, ""] }
stubs.patch("/v1/patches") { |env| seen = env; [204, {}, ""] }
stubs.get("/v1/convert/x") { |env| seen = env; [200, {}, JSON.generate(12)] }
stubs.get("/v1/a") { |env| seen = env; [200, {}, JSON.generate({ "total" => 2 })] }
stubs.get("/v1/b") { |env| seen = env; [200, {}, JSON.generate({ "total" => 4 })] }

check(client.things.delete_api_things_id(id: "a/b c"), nil)

[".", "..", ""].each do |id|
  begin
    client.things.delete_api_things_id(id: id)
    raise "expected an ArgumentError"
  rescue ArgumentError => error
    check(error.message, "A path parameter cannot be #{id.inspect}")
  end
end

client.things.patch_api_things_id(id: "t-1", body: PetStore::Models::Thing.new(name: "n", deleted_at: at))
check(JSON.parse(seen.request_body), { "name" => "n", "deletedAt" => "2024-05-01T10:00:00.000000Z" })
check(seen.request_headers["Content-Type"], "application/merge-patch+json")

# A member that can be absent and can be null: nil is sent as null, so a
# PATCH can clear a value. A member that the caller does not give is left out.
client.things.patch_api_things_id(id: "t-1", body: PetStore::Models::Thing.new(deleted_at: nil, note: nil))
check(JSON.parse(seen.request_body), { "deletedAt" => nil, "note" => nil })

client.things.patch_api_things_id(id: "t-1", body: PetStore::Models::Thing.new(deleted_at: nil))
check(JSON.parse(seen.request_body), { "deletedAt" => nil })

result = client.things.get_api_events_at_ids_ref(
  at: at, ids: ["a", "b"], ref: 7,
  since: at, created: 3, tags: ["x", "y"], x_since: at, x_name: "n"
)

check(result, at)
check(seen.url.query, "created=3&since=2024-05-01T10%3A00%3A00.000000Z&tags=x&tags=y")
check(seen.request_headers["X-Since"], "2024-05-01T10:00:00.000000Z")
check(seen.request_headers["X-Name"], "n")

client.things.create_api_bulk(body: ["a"])
check(seen.request_body, '["a"]')

client.things.update_api_bulk
check(seen.request_body.to_s, "")
check(seen.request_headers.key?("Content-Type"), false)

client.things.get_api_num_n(n: 1.5, since: 2)
check(seen.url.query, "since=2")

client.things.patch_api_patches
check(seen.request_body.to_s, "")

check(client.things.get_api_convert_response(response2: "x"), 12)
check(client.things.get_api_a, PetStore::Models::PageResponse.new(total: 2))
check(client.request_api.get_api_b.total, 4)
check(client.things.respond_to?(:get_api_xayb), false)
check(client.things.respond_to?(:get_api_search), false)
check(client.things.respond_to?(:get_api_objects), false)
`

/** Models named as the hand-written classes, beside those classes. */
const CLASH_SCRIPT = `${SETUP}
stubs.get("/v1/errors") { |env| seen = env; [200, {}, JSON.generate({ "message" => "no" })] }
stubs.get("/v1/services") { |env| seen = env; [200, {}, JSON.generate([{ "name" => "s", "client" => { "name" => "c" } }])] }
stubs.post("/v1/services") { |env| seen = env; [200, {}, JSON.generate("2024-05-01T10:00:00Z")] }

error = client.errors.get_api_errors

check(error, PetStore::Models::Error.new(message: "no"))
check(PetStore::Error.ancestors.include?(StandardError), true)
check(PetStore::APIError.superclass, PetStore::Error)

services = client.services.get_api_services

check(services, [PetStore::Models::Service.new(name: "s", client: PetStore::Models::Client.new(name: "c"))])
check(client.class, PetStore::Client)
check(client.services.class.superclass, PetStore::Service)

made = client.services.create_api_services(body: PetStore::Models::Client.new(name: "c"))

check(made, ::Time.utc(2024, 5, 1, 10, 0, 0))
check(JSON.parse(seen.request_body), { "name" => "c" })
check(PetStore::Models::Models.new(count: 1).count, 1)
check(PetStore::Models::Inline.new(x: 1).x, 1)

# An inline body reads the component Owner, though a component is named
# Models and another is named Inline.
stubs.post("/v1/pets") { |env| seen = env; [200, {}, JSON.generate({ "owner" => { "id" => 2 } })] }

pet = client.pets.create_api_pets(
  body: PetStore::Models::CreateApiPetsBody.new(name: "Rex", owner: PetStore::Models::Owner.new(id: 1))
)

check(JSON.parse(seen.request_body), { "name" => "Rex", "owner" => { "id" => 1 } })
check(pet, PetStore::Models::CreateApiPetsResponse.new(owner: PetStore::Models::Owner.new(id: 2)))
`

Deno.test({
  name:
    'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that the script does not need is missing.
    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(
      await checkRuby({
        artifacts: await withClient(artifacts),
        gems: ['faraday'],
        script: PETSTORE_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - the wire SDK compiles, and sends each value in its wire form',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(wire)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/models.generated.rb',
      'pet_store/models/delete_api_objects_filters_param_items.generated.rb',
      'pet_store/models/get_api_objects_x_obj_param.generated.rb',
      'pet_store/models/get_api_search_filter_param.generated.rb',
      'pet_store/models/page_response.generated.rb',
      'pet_store/models/thing.generated.rb',
      'pet_store/request_service.generated.rb',
      'pet_store/services.generated.rb',
      'pet_store/things_service.generated.rb',
    ])

    assertEquals(
      await checkRuby({
        artifacts: await withClient(artifacts),
        gems: ['faraday'],
        script: WIRE_SCRIPT,
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the edge SDK compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge)

    // A failed run renders no files, and nothing then fails the check.
    // The parser makes the multipart body a component, so it is a model,
    // though the operation gets no method.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/files_service.generated.rb',
      'pet_store/models.generated.rb',
      'pet_store/models/create_api_files_body.generated.rb',
      'pet_store/request_service.generated.rb',
      'pet_store/services.generated.rb',
    ])

    assertEquals(
      await checkRuby({
        artifacts: await withClient(artifacts),
        gems: ['faraday'],
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - models named as the hand-written classes compile beside them',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(clash)

    assertEquals(Object.keys(artifacts).length, 14)

    assertEquals(
      await checkRuby({
        artifacts: await withClient(artifacts),
        gems: ['faraday'],
        script: CLASH_SCRIPT,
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
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkRuby({ artifacts: await withClient(artifacts), gems: ['faraday'] }), [])
  },
})

Deno.test({
  name: 'typecheck - a model with the name of a service compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Names', version: '1.0.0' },
      paths: {
        '/pets': {
          get: {
            tags: ['pets'],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': { schema: { $ref: '#/components/schemas/PetsService' } },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          PetsService: { type: 'object', properties: { name: { type: 'string' } } },
        },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/models.generated.rb',
      'pet_store/models/pets_service.generated.rb',
      'pet_store/pets_service.generated.rb',
      'pet_store/services.generated.rb',
    ])

    assertEquals(await checkRuby({ artifacts: await withClient(artifacts), gems: ['faraday'] }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one method name compile',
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
        '/envelope/{envelope_id}': toPath('envelope_id'),
        '/envelope/{envelopeID}': toPath('envelopeID'),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/services.generated.rb',
      'pet_store/things_service.generated.rb',
    ])

    assertEquals(await checkRuby({ artifacts: await withClient(artifacts), gems: ['faraday'] }), [])
  },
})

Deno.test({
  name: 'typecheck - two tags that give one service compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a': { get: { tags: ['v 1'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['v1'], responses: { '204': { description: 'done' } } } },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/services.generated.rb',
      'pet_store/v1_service.generated.rb',
    ])

    assertEquals(await checkRuby({ artifacts: await withClient(artifacts), gems: ['faraday'] }), [])
  },
})

Deno.test({
  name: 'typecheck - an SDK with an operation that the run leaves out compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a': { get: { tags: ['v 1'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['v1'], responses: { '204': { description: 'done' } } } },
      },
    }, { '/a': { get: [] } })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'pet_store/services.generated.rb',
      'pet_store/v1_service.generated.rb',
    ])

    assertEquals(await checkRuby({ artifacts: await withClient(artifacts), gems: ['faraday'] }), [])
  },
})
