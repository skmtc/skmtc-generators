# @skmtc/gen-go-json

A Go type for each schema of an OpenAPI document, read and written by
`encoding/json` of the standard library. The output needs no other
package, and targets Go 1.24 or later.

```go
// An order.
type Order struct {
	// The id of the order.
	ID string `json:"id"`
	Status OrderStatus `json:"status"`
	Items []OrderItem `json:"items"`
	ShippingAddress *Address `json:"shippingAddress,omitzero"`
	Notes *string `json:"notes,omitzero"`
	PlacedAt *time.Time `json:"placedAt,omitzero"`
}
```

Its style follows [go-github](https://github.com/google/go-github): one
flat package, exported names with Go's initialisms (`ID`, `URL`), and a
pointer for a value that can be absent.

## What it writes

| Schema | Go |
|---|---|
| An object with properties | `type Order struct { … }` |
| A property | A field with a `json` tag. A property that can be absent has `omitzero` |
| A string with an `enum` | `type OrderStatus string`, and a constant for each value (`OrderStatusPending`) |
| A string, a number, an integer, a boolean | `string`, `float64`, `int64`, `bool`. The formats `float` and `int32` give `float32` and `int32` |
| A string with the format `date-time` | `time.Time`, or `*time.Time` where it can be absent |
| A string with the format `byte` | `[]byte` |
| An array | `[]Pet` |
| An object with `additionalProperties` only | `map[string]T` |
| An object with no properties, a schema with no type | `map[string]any`, `any` |
| A `oneOf` or an `anyOf` | `json.RawMessage` |
| A `$ref` | The name of the model |

Each model is in a file of its own (`order.generated.go`), and every file
is in one folder. The files of one folder are one Go package, so a model
refers to another one with no import.

### A value that can be absent

The zero value of a Go type (`0`, `""`, `false`) is a value that an API
can send. So a field that can be absent, or that can be `null`, is a
pointer, and `nil` is the absent value:

```go
Notes *string `json:"notes,omitzero"`
```

A `time.Time` is a pointer in the same way. `encoding/json` reads `null`
into the zero time and writes the zero time as the year 1, so the zero
time cannot be the absent value.

A slice, a map, `any` and `json.RawMessage` are not pointers: `nil` is
their absent value. `omitzero` leaves a `nil` value out of the JSON.

A struct holds a model of its own cycle through a pointer
(`Children []*Category`), because a Go struct cannot hold itself.

### A type, or an alias

A struct, an enum and a scalar are a type of their own:
`type Count int32`. Every other schema is an alias, a second name of the
Go type: `type Tags = []string`, `type Timestamp = time.Time`. An alias
keeps the methods of its type, and `time.Time` and `json.RawMessage` need
theirs to write JSON.

### An inline object

Go has no struct that a field can declare in place and that a caller can
name. An inline object is a struct of its own, in a file of its own
(`order_gift.generated.go`), so that each file that uses it finds one
declaration. Its name comes from its place in the document: the property
`gift` of `Order` gives `OrderGift`.

## Set up a project

1. Point `basePath` at the folder of your Go package. The package gets
   the name of that folder, in lower case: `./pkg/petstore` gives
   `package petstore`. A folder with no name that Go can use gives
   `package api`.
2. Set `settings.formatter` to `"gofmt -w"` in `skmtc.config.json`. The
   generator does not align the columns of a struct, and `gofmt` does.

## Limits

- A `oneOf` or an `anyOf` is `json.RawMessage`: the JSON as the API sent
  it. Go has no type that is one of several types. Read the value into
  the member you expect with `json.Unmarshal`.
- A struct of an object with `additionalProperties` keeps its declared
  properties only. `encoding/json` leaves out a key that the struct has
  no field for.
- An inline enum is a `string`. Only a component that is an enum gets a
  type and constants.
- An `allOf` that keeps a `$ref` fails the run, and the message names
  the setting that makes the parser merge it
  (`settings.parse.intersections`).
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) gives an alias that
  refers to itself, which Go refuses. Clone the generator and declare
  that model as a type in `toIdentifierType` of `src/base.ts`.
- Every type is in one package, so each name must be different in the
  whole package. A model named as the hand-written client of
  `@skmtc/gen-go-http` names a type (`Client`, `Response`,
  `ErrorResponse`) gets the suffix `Model`: `ResponseModel`. These
  clashes remain. For each, give one of the two another name in the
  document or with an overlay, or change the name in a clone of the
  generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | An inline object and a component | The property `gift` of `Order`, beside a component `OrderGift` | The inline struct gets a counter (`OrderGift2`), and the run adds a `DUPLICATE_NAME` warning. With `settings.generate.deduplicate` set to `"none"`, the run fails and names the type |
  | Two inline objects | The properties `ship_to` and `shipTo` of one object | The run fails: `has two schemas for the type 'OrderShipTo'`, with the place of each |
  | The suffix `Model` and a component | `Response` beside `ResponseModel` | No failure: the second of the two is `ResponseModel2`, with a `DUPLICATE_NAME` warning in the manifest |
  | A constant of an enum and a type | `Order: { enum: ['status'] }` beside a component `OrderStatus` | The Go compiler reports `OrderStatus redeclared` |
- A property name must be one that `encoding/json` reads from a struct
  tag: not empty, and letters, digits, spaces and common signs only. Any
  other name (`a,b`, `temp°C`) fails the run, and the message names it.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-go-json` copies the source into your
project. The names and the kind of each declaration are in `src/base.ts`.
The Go type of each schema type is one class behind the router in
`src/GoJson.ts`.
