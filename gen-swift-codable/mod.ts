export {
  swiftCodableEntry as default,
  swiftCodableProjections,
} from './src/mod.ts'
export { SwiftCodableProjection } from './src/SwiftCodableProjection.ts'
// For a generator that writes Swift types of its own, such as the
// parameters of a client method: the router, and the name rule that a
// scope of the router takes.
export {
  type SwiftCodablePlace,
  type SwiftCodableValueFn,
  toSwiftCodableValue,
} from './src/SwiftCodable.ts'
export { toTypeName as toSwiftCodableTypeName } from './src/base.ts'
