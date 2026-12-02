# @skmtc/gen-java-jackson

A Java record for each schema of an OpenAPI document, read and written
by [Jackson](https://github.com/FasterXML/jackson). The output needs
`jackson-databind` 2.15 or later, and targets Java 17 or later.

```java
/**
 * An order.
 *
 * @param id The id of the order.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record Order(
  @JsonProperty("id") String id,
  @JsonProperty("status") OrderStatus status,
  @JsonProperty("items") List<OrderItem> items,
  @JsonProperty("shippingAddress") @JsonInclude(JsonInclude.Include.NON_NULL) Address shippingAddress,
  @JsonProperty("notes") @JsonInclude(JsonInclude.Include.NON_NULL) String notes,
  @JsonProperty("placedAt") @JsonInclude(JsonInclude.Include.NON_NULL) OffsetDateTime placedAt
) {}
```

Its style is that of a hand-written Jackson model: one flat package, one
public type in each file, a record for data, and the key on the wire in
an annotation.

## What it writes

| Schema | Java |
|---|---|
| An object with properties | `public record Order(…) {}` |
| A property | A component with `@JsonProperty`. A property that can be absent has `@JsonInclude(JsonInclude.Include.NON_NULL)` |
| A string with an `enum` | `public enum OrderStatus { … }`, with a constant for each value (`PENDING`) and the value on the wire in `value()` |
| A string, a number, an integer, a boolean | `String`, `Double`, `Long`, `Boolean`. The formats `float` and `int32` give `Float` and `Integer` |
| A string with the format `date-time`, `date` or `uuid` | `OffsetDateTime`, `LocalDate`, `UUID` |
| An array | `List<Pet>` |
| An object with `additionalProperties` only | `Map<String, T>` |
| An object with no properties, a schema with no type | `Map<String, Object>`, `Object` |
| A `oneOf` or an `anyOf` | `JsonNode` |
| A `$ref` | The name of the model |
| A description | A doc comment above the declaration. A record describes each property with `@param` |

Each model is in a file of its name (`Order.java`), and every file is in
one folder. The files of one folder are one Java package, so a model
refers to another one with no import.

### A value that can be absent

Every type of a component is a class, so each can be `null`, and `null`
is the absent value. A number is `Long` and not `long`: `0` is a value
that an API can send.

The annotation says what a `null` writes:

```java
@JsonProperty("line2") String line2,                                                  // required: "line2": null
@JsonProperty("notes") @JsonInclude(JsonInclude.Include.NON_NULL) String notes       // can be absent: left out
```

A record does not refuse a `null` in a required component. A `readOnly`
or a `writeOnly` property is never required, because one record serves
the request and the response.

### A model that is not an object and not an enum

Java has no alias. A model that is an array, a map, a scalar, a union or
a `$ref` is a record with the one component `value`, and Jackson reads
and writes it as the JSON of that component:

```java
public record Tags(
  @JsonValue List<String> value
) {
  @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
  public Tags {}
}
```

`new Tags(List.of("a", "b"))` is written as `["a", "b"]`.

### An enum

```java
public enum OrderStatus {
  PENDING("pending"),
  SHIPPED("shipped");

  private final String value;

  OrderStatus(String value) {
    this.value = value;
  }

  @JsonValue
  public String value() {
    return value;
  }
}
```

### An inline object

A record cannot declare a type in place of the type of a component. An
inline object is a record of its own, in a file of its own
(`OrderGift.java`). Its name comes from its place in the document: the
property `gift` of `Order` gives `OrderGift`.

### Names

A type keeps the name of its schema, with a capital first: `pet_status`
is `PetStatus`. A component is in camel case, and a constant of an enum
in capitals: `ship_to` is `shipTo`, and `in progress` is `IN_PROGRESS`.
A component that is a reserved word of Java gets a trailing underscore
(`class_`). Two keys that give one name get a number (`userId`,
`userId2`). The key on the wire is always the one of the document.

## Set up a project

1. Point `basePath` at the folder of your Java package. With a folder
   named `java` in the path (`./src/main/java/com/acme/orders`), the
   package is the folders below it: `com.acme.orders`. With none, it is
   the last folder.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Java
   wants a public type in a file of its name. With the default suffix
   the file is `Order.generated.java`, and `javac` refuses it.
3. Register `JavaTimeModule` of `jackson-datatype-jsr310` on your
   `ObjectMapper` when the document has a `date-time` or a `date`.
4. Set `settings.formatter` to your formatter, such as
   `google-java-format`. The generator does not wrap lines.

## Limits

- A `oneOf` or an `anyOf` is `JsonNode`: the JSON as the API sent it. A
  Java type cannot be one of several types that do not know of each
  other. Read the value into the member you expect with
  `ObjectMapper.treeToValue`.
- An enum is closed. Jackson fails on a value that the API adds later,
  unless the `ObjectMapper` reads an unknown value as `null`
  (`READ_UNKNOWN_ENUM_VALUES_AS_NULL`).
- An inline enum is a `String`. Only a component that is an enum gets an
  enum type. An enum of numbers is `Long` or `Double`.
- A record of an object with `additionalProperties` keeps its declared
  properties only.
- A string with the format `byte` or `binary` is a `String`.
- An `allOf` that keeps a `$ref` fails the run, and the message names
  the setting that makes the parser merge it
  (`settings.parse.intersections`).
- Every type is in one package, so each name must be different in the
  whole package. A model named as a type that the generated code reads
  (`List`, `Map`, `String`, `Object`, `JsonNode`) gets the suffix
  `Model`: `ListModel`. These clashes remain. For each, give one of the
  two another name in the document or with an overlay, or change the
  name in a clone of the generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | An inline object and a component | The property `gift` of `Order`, beside a component `OrderGift` | The run fails: `has two schemas for the type 'OrderGift'`, with the place of each. When the run gets to the inline object first, the message is `Registered definition mismatch: 'OrderGift'` |
  | Two inline objects | The properties `ship_to` and `shipTo` of one object | The same message |
  | Two components that give one type name | `pet_status` beside `PetStatus` | The engine gives the second one a counter (`PetStatus2`), and keeps it in the file of the first. `javac` refuses a public type that is not in the file of its name |
  | Two components whose names differ in case only | `Pet` beside `PET` | Both go into one file, and `javac` refuses the second |
  | The suffix `Model` and a component | `List` beside `ListModel` | The same as two components of one type name |
- A record has at most 255 components, which is the limit of Java for
  the parameters of a constructor. `javac` reports an object with more
  properties.
- The files are UTF-8. Compile them with `-encoding UTF-8` on a JDK
  older than 18.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-jackson` copies the source
into your project. The names and the kind of each declaration are in
`src/base.ts`. The Java type of each schema type is one class behind the
router in `src/Jackson.ts`.
