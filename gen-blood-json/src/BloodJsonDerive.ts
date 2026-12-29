import { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'

/** What a model derives: its JSON, `==`, and its text for a log or an `assert`. */
export const MODEL_DERIVE = new BloodAttribute({
  name: 'derive',
  arguments: ['std.Json', 'Eq', 'Show'],
})

/** What an enum of strings derives. It holds no text, so it can be copied. */
export const ENUM_DERIVE = new BloodAttribute({
  name: 'derive',
  arguments: ['std.Json', 'Copy', 'Eq', 'Show'],
})

/** What a union derives. Its `std.Json` is written by hand: see `BloodJsonUnionCodec`. */
export const UNION_DERIVE = new BloodAttribute({ name: 'derive', arguments: ['Eq', 'Show'] })
