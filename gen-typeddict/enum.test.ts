/**
 * Engine gate for the enums of booleans, integers and numbers: each row
 * of the README table, through the real pipeline. `test/enum_use_check.py`
 * gives this same output to pyright.
 */
import { scalarEnumDocument, scalarEnumDocument31 } from '@skmtc/test-support'
import { assertEquals, assertStringIncludes } from '@std/assert'
import typedDictEntry from './mod.ts'
import { generate } from './test/generate.ts'

const HEADER = 'from __future__ import annotations\n\n'
// A file with no import.
const PLAIN = `${HEADER}\n`
const LITERAL = `${HEADER}from typing import Literal\n\n\n`

Deno.test('a boolean enum with one value, and an integer enum, keep their values', () => {
  const { artifacts, manifest } = generate(typedDictEntry, scalarEnumDocument)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertEquals(artifacts['typed_dicts/deleted_typed_dict.py'], `${LITERAL}type DeletedTypedDict = Literal[True]\n`)
  assertEquals(artifacts['typed_dicts/kept_typed_dict.py'], `${LITERAL}type KeptTypedDict = Literal[False]\n`)
  // The values are in the order of the document.
  assertEquals(artifacts['typed_dicts/level_typed_dict.py'], `${LITERAL}type LevelTypedDict = Literal[1, 2, 3]\n`)
  assertEquals(artifacts['typed_dicts/offset_typed_dict.py'], `${LITERAL}type OffsetTypedDict = Literal[-1, 0]\n`)
  // One value is an enum too.
  assertEquals(artifacts['typed_dicts/single_typed_dict.py'], `${LITERAL}type SingleTypedDict = Literal[7]\n`)
  // The largest and the smallest safe integer.
  assertEquals(
    artifacts['typed_dicts/safe_edge_typed_dict.py'],
    `${LITERAL}type SafeEdgeTypedDict = Literal[9007199254740991, -9007199254740991]\n`,
  )
})

Deno.test('an enum that limits nothing, or that cannot be written, stays a plain type', () => {
  const { artifacts } = generate(typedDictEntry, scalarEnumDocument)

  // `true` and `false` are each boolean.
  assertEquals(artifacts['typed_dicts/any_boolean_typed_dict.py'], `${PLAIN}type AnyBooleanTypedDict = bool\n`)
  assertEquals(artifacts['typed_dicts/nullable_any_boolean_typed_dict.py'], `${PLAIN}type NullableAnyBooleanTypedDict = bool | None\n`)
  // One step outside the safe range, positive and negative: the parser can have rounded the value.
  assertEquals(artifacts['typed_dicts/unsafe_typed_dict.py'], `${PLAIN}type UnsafeTypedDict = int\n`)
  assertEquals(artifacts['typed_dicts/unsafe_negative_typed_dict.py'], `${PLAIN}type UnsafeNegativeTypedDict = int\n`)
  // A list with `null` only has no integer to write.
  assertEquals(artifacts['typed_dicts/only_null_typed_dict.py'], `${PLAIN}type OnlyNullTypedDict = int | None\n`)
  // Python has no `Literal` of a float.
  assertEquals(artifacts['typed_dicts/ratio_typed_dict.py'], `${PLAIN}type RatioTypedDict = float\n`)
})

Deno.test('a null in the list is a member of the Literal, in OpenAPI 3.0 and 3.1', () => {
  for (const document of [scalarEnumDocument, scalarEnumDocument31]) {
    const { artifacts, manifest } = generate(typedDictEntry, document)

    assertEquals(JSON.stringify(manifest.results).includes('error'), false)

    assertEquals(
      artifacts['typed_dicts/nullable_deleted_typed_dict.py'],
      `${LITERAL}type NullableDeletedTypedDict = Literal[True, None] | None\n`,
    )
    assertEquals(
      artifacts['typed_dicts/nullable_level_typed_dict.py'],
      `${LITERAL}type NullableLevelTypedDict = Literal[1, 2, None] | None\n`,
    )
    // The test for both values ignores the `null`.
    assertEquals(artifacts['typed_dicts/nullable_any_boolean_typed_dict.py'], `${PLAIN}type NullableAnyBooleanTypedDict = bool | None\n`)
    assertEquals(artifacts['typed_dicts/unsafe_typed_dict.py'], `${PLAIN}type UnsafeTypedDict = int\n`)
  }
})

Deno.test('a const of OpenAPI 3.1 is an enum of one value', () => {
  const { artifacts } = generate(typedDictEntry, scalarEnumDocument31)

  assertEquals(artifacts['typed_dicts/const_integer_typed_dict.py'], `${LITERAL}type ConstIntegerTypedDict = Literal[1]\n`)
  assertEquals(artifacts['typed_dicts/const_boolean_typed_dict.py'], `${LITERAL}type ConstBooleanTypedDict = Literal[True]\n`)
})

Deno.test('the parser decides what an enum is: a list that it removes, and a boolean with no type', () => {
  const { artifacts, manifest } = generate(typedDictEntry, scalarEnumDocument)

  // `[1, 'two']` is not a list of integers, so the parser removes it and says so.
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'INVALID_ENUM')
  assertEquals(artifacts['typed_dicts/removed_typed_dict.py'], `${PLAIN}type RemovedTypedDict = int\n`)

  // No `type`, and a boolean `default`: the parser reads a boolean, and its enum has one value.
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'MISSING_BOOLEAN_TYPE')
  assertEquals(artifacts['typed_dicts/untyped_typed_dict.py'], `${LITERAL}type UntypedTypedDict = Literal[True]\n`)
})

Deno.test('an inline property, an array and a union write the enum, with one import of each name', () => {
  const { artifacts } = generate(typedDictEntry, scalarEnumDocument)

  // An enum of one value stays in its place. The parser makes an enum of
  // two values or more, and a union, a component of its own.
  assertEquals(
    artifacts['typed_dicts/account_typed_dict.py'],
    `${HEADER}from typing import Literal, NotRequired, TypedDict

from .account_properties_count_typed_dict import AccountPropertiesCountTypedDict
from .account_properties_flag_typed_dict import AccountPropertiesFlagTypedDict
from .account_properties_levels_items_typed_dict import AccountPropertiesLevelsItemsTypedDict
from .level_typed_dict import LevelTypedDict


class AccountTypedDict(TypedDict):
    deleted: Literal[False]

    level: LevelTypedDict

    levels: NotRequired[list[AccountPropertiesLevelsItemsTypedDict]]

    flag: NotRequired[AccountPropertiesFlagTypedDict]

    count: NotRequired[AccountPropertiesCountTypedDict]

`,
  )

  assertEquals(
    artifacts['typed_dicts/account_properties_levels_items_typed_dict.py'],
    `${LITERAL}type AccountPropertiesLevelsItemsTypedDict = Literal[1, 2]\n`,
  )
  assertEquals(
    artifacts['typed_dicts/account_properties_flag_typed_dict.py'],
    `${LITERAL}type AccountPropertiesFlagTypedDict = Literal[False] | int\n`,
  )
  assertEquals(
    artifacts['typed_dicts/account_properties_count_one_of0_typed_dict.py'],
    `${LITERAL}type AccountPropertiesCountOneOf0TypedDict = Literal[0, 1]\n`,
  )
  assertStringIncludes(
    artifacts['typed_dicts/account_properties_count_typed_dict.py'],
    'type AccountPropertiesCountTypedDict = AccountPropertiesCountOneOf0TypedDict | float\n',
  )

  assertStringIncludes(artifacts['typed_dicts/gone_typed_dict.py'], '    deleted: Literal[True]\n\n')
  assertStringIncludes(artifacts['typed_dicts/customer_typed_dict.py'], '    deleted: NotRequired[Literal[False]]\n\n')
})
