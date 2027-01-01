/**
 * The keys of other tools that `forge normalize` maps to `x-forge-*` keys:
 * Fern's `x-fern-*` and Cloudflare's `x-sensitive` (spec §4.1). They are
 * read for compatibility with Cloudflare's CLI generator. A native
 * `x-forge-*` key wins over its vendor key, as in Forge, and an enrichment
 * wins over both (spec R0). Only the vendor keys whose native key this
 * generator reads are here.
 *
 * Ported from cloudflare/forge `src/bin/forge/normalize/vendor/fern.rs` and
 * `cloudflare.rs`, at commit 0d18774. Copyright Cloudflare, Inc. Licensed
 * under Apache-2.0. Each class reads one kind of object, as Forge's
 * normalizers do.
 */
import type { Maybe } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import * as v from 'valibot'
import { CheckedExtensions } from './CheckedExtensions.ts'
import type { ExtensionProblem } from './CheckedExtensions.ts'
import { type Availability, availabilitySchema } from './enrichments.ts'
import {
  type ExtensionFieldsArgs,
  ForgeParameterExtensions,
  ForgeSchemaExtensions,
  groupNameSchema,
} from './ForgeExtensions.ts'

/** The vendor keys of an Operation Object, by the native key each maps to. */
const operationVendorSchema = v.object({
  /** `x-forge-group-name`. Forge writes an array of plain names as a dotted string; both read the same here. */
  'x-fern-sdk-group-name': setting(groupNameSchema),
  /** `x-forge-method-name`. */
  'x-fern-sdk-method-name': setting(v.string()),
  /** `x-forge-availability`. */
  'x-fern-availability': setting(availabilitySchema),
})

/**
 * The vendor keys of an Operation Object, checked. A value of the wrong type
 * is left out. `x-fern-ignore` is not read, as its native key `x-forge-skip`
 * is not.
 */
export class OperationVendorExtensions {
  group: Maybe<string[]>
  name: Maybe<string>
  availability: Maybe<Availability>

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const keys = new CheckedExtensions({ schema: operationVendorSchema, fields: extensionFields }).values

    this.group = keys['x-fern-sdk-group-name']
    this.name = keys['x-fern-sdk-method-name']
    this.availability = keys['x-fern-availability']
  }
}

/** The vendor keys of a Parameter Object: `x-fern-parameter-name` maps to `x-forge-parameter-name`. */
const parameterVendorSchema = v.object({ 'x-fern-parameter-name': setting(v.string()) })

/** What the keys of a Parameter Object give: the native `x-forge-*` key, else the vendor key that Forge maps to it. */
export class ParameterKeys {
  /** `x-forge-parameter-name`, else `x-fern-parameter-name`. */
  name: Maybe<string>
  /** A sentence for each `x-forge-*` value left out. */
  problems: ExtensionProblem[]

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const forge = new ForgeParameterExtensions({ extensionFields })

    const vendor = new CheckedExtensions({ schema: parameterVendorSchema, fields: extensionFields }).values

    this.name = forge.name.or(vendor['x-fern-parameter-name'])
    this.problems = forge.problems
  }
}

/** The vendor keys of a Schema Object, by the native key each maps to. */
const schemaVendorSchema = v.object({
  /** `x-forge-property-name`. */
  'x-fern-property-name': setting(v.string()),
  /** `x-forge-sensitive`. */
  'x-sensitive': setting(v.boolean()),
})

/** The vendor keys of a parameter's or a property's schema, checked. */
class SchemaVendorExtensions {
  name: Maybe<string>
  sensitive: Maybe<boolean>

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const keys = new CheckedExtensions({ schema: schemaVendorSchema, fields: extensionFields }).values

    this.name = keys['x-fern-property-name']
    this.sensitive = keys['x-sensitive']
  }
}

/**
 * What the keys of a parameter's or a property's schema give: the native
 * `x-forge-*` key, else the vendor key that Forge maps to it.
 */
export class SchemaKeys {
  /** `x-forge-property-name`, else `x-fern-property-name`. */
  name: Maybe<string>
  /** `x-forge-sensitive`, else `x-sensitive`. */
  sensitive: Maybe<boolean>
  /** A sentence for each `x-forge-*` value left out. */
  problems: ExtensionProblem[]

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const forge = new ForgeSchemaExtensions({ extensionFields })
    const vendor = new SchemaVendorExtensions({ extensionFields })

    this.name = forge.name.or(vendor.name)
    this.sensitive = forge.sensitive.or(vendor.sensitive)
    this.problems = forge.problems
  }
}
