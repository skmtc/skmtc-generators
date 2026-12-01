/**
 * Engine gate for the enums of booleans, integers and numbers: each row
 * of the README table, through the real pipeline. `test/enum_check.py`
 * loads this same output and gives it values.
 */
import { scalarEnumDocument, scalarEnumDocument31 } from '@skmtc/test-support'
import { assertEquals, assertStringIncludes } from '@std/assert'
import pydanticEntry from './mod.ts'
import { generate } from './test/generate.ts'

const HEADER = 'from __future__ import annotations\n\n'
// A file with no import.
const PLAIN = `${HEADER}\n`
const BOOL = `${HEADER}from typing import Literal\n\nfrom .._models import ExactBool\n\n\n`
const INT = `${HEADER}from typing import Literal\n\nfrom .._models import ExactInt\n\n\n`

Deno.test('a boolean enum with one value, and an integer enum, keep their values', () => {
  const { artifacts, manifest } = generate(pydanticEntry, scalarEnumDocument)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  // Each file imports `Literal` and only the alias that it uses.
  assertEquals(artifacts['types/deleted.py'], `${BOOL}type Deleted = ExactBool[Literal[True]]\n`)
  assertEquals(artifacts['types/kept.py'], `${BOOL}type Kept = ExactBool[Literal[False]]\n`)
  // The values are in the order of the document.
  assertEquals(artifacts['types/level.py'], `${INT}type Level = ExactInt[Literal[1, 2, 3]]\n`)
  assertEquals(artifacts['types/offset.py'], `${INT}type Offset = ExactInt[Literal[-1, 0]]\n`)
  // One value is an enum too.
  assertEquals(artifacts['types/single.py'], `${INT}type Single = ExactInt[Literal[7]]\n`)
  // The largest and the smallest safe integer.
  assertEquals(
    artifacts['types/safe_edge.py'],
    `${INT}type SafeEdge = ExactInt[Literal[9007199254740991, -9007199254740991]]\n`,
  )
})

Deno.test('an enum that limits nothing, or that cannot be written, stays a plain type', () => {
  const { artifacts } = generate(pydanticEntry, scalarEnumDocument)

  // `true` and `false` are each boolean.
  assertEquals(artifacts['types/any_boolean.py'], `${PLAIN}type AnyBoolean = bool\n`)
  assertEquals(artifacts['types/nullable_any_boolean.py'], `${PLAIN}type NullableAnyBoolean = bool | None\n`)
  // One step outside the safe range, positive and negative: the parser can have rounded the value.
  assertEquals(artifacts['types/unsafe.py'], `${PLAIN}type Unsafe = int\n`)
  assertEquals(artifacts['types/unsafe_negative.py'], `${PLAIN}type UnsafeNegative = int\n`)
  // A list with `null` only has no integer to write.
  assertEquals(artifacts['types/only_null.py'], `${PLAIN}type OnlyNull = int | None\n`)
  // Python has no `Literal` of a float.
  assertEquals(artifacts['types/ratio.py'], `${PLAIN}type Ratio = float\n`)
})

Deno.test('a null in the list is a member of the Literal, in OpenAPI 3.0 and 3.1', () => {
  for (const document of [scalarEnumDocument, scalarEnumDocument31]) {
    const { artifacts, manifest } = generate(pydanticEntry, document)

    assertEquals(JSON.stringify(manifest.results).includes('error'), false)

    assertEquals(
      artifacts['types/nullable_deleted.py'],
      `${BOOL}type NullableDeleted = ExactBool[Literal[True, None]] | None\n`,
    )
    assertEquals(
      artifacts['types/nullable_level.py'],
      `${INT}type NullableLevel = ExactInt[Literal[1, 2, None]] | None\n`,
    )
    // The test for both values ignores the `null`.
    assertEquals(artifacts['types/nullable_any_boolean.py'], `${PLAIN}type NullableAnyBoolean = bool | None\n`)
    assertEquals(artifacts['types/unsafe.py'], `${PLAIN}type Unsafe = int\n`)
  }
})

Deno.test('the parser decides what an enum is: a list that it removes, and a boolean with no type', () => {
  const { artifacts, manifest } = generate(pydanticEntry, scalarEnumDocument)

  // `[1, 'two']` is not a list of integers, so the parser removes it and says so.
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'INVALID_ENUM')
  assertEquals(artifacts['types/removed.py'], `${PLAIN}type Removed = int\n`)

  // No `type`, and a boolean `default`: the parser reads a boolean, and its enum has one value.
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'MISSING_BOOLEAN_TYPE')
  assertEquals(artifacts['types/untyped.py'], `${BOOL}type Untyped = ExactBool[Literal[True]]\n`)
})

Deno.test('an inline property, an array and a union write the enum, with one import of each name', () => {
  const { artifacts } = generate(pydanticEntry, scalarEnumDocument)

  assertEquals(
    artifacts['types/account.py'],
    `${HEADER}from typing import Literal

from .._models import BaseModel, ExactBool, ExactInt
from .level import Level


class Account(BaseModel):
    deleted: ExactBool[Literal[False]]

    level: Level

    levels: list[ExactInt[Literal[1, 2]]] | None = None

    flag: ExactBool[Literal[False]] | int | None = None

    count: ExactInt[Literal[0, 1]] | float | None = None

`,
  )

  assertStringIncludes(artifacts['types/gone.py'], '    deleted: ExactBool[Literal[True]]\n\n')
  assertStringIncludes(artifacts['types/customer.py'], '    deleted: ExactBool[Literal[False]] | None = None\n\n')
})
