/**
 * Engine gate for the names of fields: the Python name of one field is
 * never the key of another field of its class. `test/names_check.py`
 * loads this same output and reads wire JSON into it.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import pydanticEntry from './mod.ts'
import { generate } from './test/generate.ts'
import { names } from '@skmtc/test-support/documents/names.pydantic'

const alias = (name: string, type: string, key: string) =>
  `    ${name}: ${type} | None = Field(default=None, validation_alias="${key}", serialization_alias="${key}")\n`

Deno.test('a key that is a valid name keeps it, in either order of the properties', () => {
  const { artifacts, manifest } = generate(pydanticEntry, names)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  // The trap: `@id` came first and took `id`, so `id` became `id_2`. The
  // response `{"id": "7"}` then filled both fields.
  for (const path of ['types/ld_first.py', 'types/ld_second.py']) {
    assertStringIncludes(artifacts[path], '    id: str | None = None\n')
    assertStringIncludes(artifacts[path], alias('id_2', 'str', '@id'))
  }

  for (const path of ['types/user_first.py', 'types/user_second.py']) {
    assertStringIncludes(artifacts[path], '    user_id: int | None = None\n')
    assertStringIncludes(artifacts[path], alias('user_id_2', 'str', 'userId'))
  }
})

Deno.test('a reserved name does not take the key of another field', () => {
  const { artifacts } = generate(pydanticEntry, names)

  // `date` gives `date_`, and `model_x` gives `model_x_`. Each is a key here.
  for (const path of ['types/day_first.py', 'types/day_second.py']) {
    assertStringIncludes(artifacts[path], '    date_: str | None = None\n')
    assertStringIncludes(artifacts[path], alias('date__2', 'date', 'date'))
  }

  for (const path of ['types/model_first.py', 'types/model_second.py']) {
    assertStringIncludes(artifacts[path], '    model_x_: int | None = None\n')
    assertStringIncludes(artifacts[path], alias('model_x__2', 'str', 'model_x'))
  }
})

Deno.test('three keys of one name, and a number that is a key too', () => {
  const { artifacts } = generate(pydanticEntry, names)

  assertStringIncludes(artifacts['types/three.py'], alias('user_id_2', 'str', 'user-id'))
  assertStringIncludes(artifacts['types/three.py'], alias('user_id_3', 'int', 'userId'))
  assertStringIncludes(artifacts['types/three.py'], '    user_id: bool | None = None\n')

  // An empty key gives `field_`, which is the key of the other field. That
  // key is not its own name: it gives `field`.
  assertStringIncludes(artifacts['types/odd.py'], alias('field__2', 'str', ''))
  assertStringIncludes(artifacts['types/odd.py'], alias('field', 'int', 'field_'))

  // `id_2` is a key, so `@id` cannot have it.
  assertStringIncludes(artifacts['types/numbered.py'], alias('id_3', 'str', '@id'))
  assertStringIncludes(artifacts['types/numbered.py'], '    id: str | None = None\n')
  assertStringIncludes(artifacts['types/numbered.py'], '    id_2: int | None = None\n')
})

Deno.test('with no clash, each name is that of 0.3.0', () => {
  const { artifacts } = generate(pydanticEntry, names)

  assertStringIncludes(artifacts['types/plain.py'], alias('ship_to', 'str', 'shipTo'))
  assertStringIncludes(artifacts['types/plain.py'], alias('field_1', 'str', '+1'))
  assertStringIncludes(artifacts['types/plain.py'], alias('field_1_2', 'str', '-1'))
  assertStringIncludes(artifacts['types/plain.py'], '    id: str | None = None\n')
})
