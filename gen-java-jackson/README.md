# @skmtc/gen-java-jackson

A Java record for each schema of an OpenAPI document, read and written by
[Jackson](https://github.com/FasterXML/jackson). The output needs
`jackson-databind` 2.15 or later, and targets Java 17 or later.

```java
/**
 * An order.
 *
 * @param id The id of the order.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Order(
  @JsonProperty("id") String id,
  @JsonProperty("status") OrderStatus status,
  @JsonProperty("items") List<OrderItem> items,
  @JsonProperty("shippingAddress") Address shippingAddress,
  @JsonProperty("placedAt") OffsetDateTime placedAt,
  @JsonProperty("gift") OrderGift gift
) {
  @JsonIgnoreProperties(ignoreUnknown = true)
  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record OrderGift(
    @JsonProperty("wrap") Boolean wrap
  ) {}
}
```

Its style is that of
[line-bot-sdk-java](https://github.com/line/line-bot-sdk-java), the official
Java SDK of LINE: one public type in each file, a record for data, the key on
the wire in an annotation, and `null` for a value that is absent.

## What it writes

| Schema                                                        | Java                                                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| An object with properties                                     | `public record Order(…) {}`                                                                                   |
| A property                                                    | A component with `@JsonProperty`                                                                              |
| A string with an `enum`                                       | `public enum OrderStatus { … }`, with a constant for each value (`PENDING`) and the constant `UNDEFINED` last |
| A string, a number, an integer, a boolean                     | `String`, `Double`, `Long`, `Boolean`. The formats `float` and `int32` give `Float` and `Integer`             |
| A string with the format `date-time`, `date`, `uuid` or `uri` | `OffsetDateTime`, `LocalDate`, `UUID`, `URI`                                                                  |
| An array                                                      | `List<Pet>`                                                                                                   |
| An object with `additionalProperties` only                    | `Map<String, T>`                                                                                              |
| An object with no properties, a schema with no type           | `Map<String, Object>`, `Object`                                                                               |
| A `oneOf` or an `anyOf`                                       | `JsonNode`                                                                                                    |
| A `$ref`                                                      | The name of the model                                                                                         |
| An inline object, an inline enum                              | A record or an enum inside the type of the file                                                               |
| A description                                                 | A doc comment above the declaration. A record describes each property with `@param`                           |

Each model is in a file of its name (`Order.java`), and every file is in one
folder. The files of one folder are one Java package, so a model refers to
another one with no import.

### A value that can be absent

Every type of a component is a class, so each can be `null`, and `null` is the
absent value. A number is `Long` and not `long`: `0` is a value that an API can
send.

A record leaves a component that is `null` out of the JSON it writes. So a
required property and one that can be absent have the same form, and a record
does not refuse a `null` in a required component.

### An enum

```java
public enum OrderStatus {
  @JsonProperty("pending") PENDING,
  @JsonProperty("in progress") IN_PROGRESS,
  @JsonEnumDefaultValue UNDEFINED
}
```

Jackson writes a constant as the value in its annotation, and reads one from it.
With `READ_UNKNOWN_ENUM_VALUES_USING_DEFAULT_VALUE` on the `ObjectMapper`, it
reads a value that the enum does not know as `UNDEFINED`, so a value that the
API adds later does not stop the read. Without that setting, such a value is an
error.

### A model that is not an object and not an enum

Java has no alias. A model that is an array, a map, a scalar, a union or a
`$ref` is a record with the one component `value`, and Jackson reads and writes
it as the JSON of that component:

```java
public record Tags(
  @JsonValue List<String> value
) {
  @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
  public Tags {}
}
```

`new Tags(List.of("a", "b"))` is written as `["a", "b"]`.

### An inline object and an inline enum

A record cannot declare a type in place of the type of a component. An inline
object is a record, and an inline enum is an enum, inside the type of the file
that reads it. Its name is the name of what holds it and its place there:

| Place                                        | Name                                                  |
| -------------------------------------------- | ----------------------------------------------------- |
| The property `gift` of `Order`               | `OrderGift`, in `Order.java`                          |
| The items of the property `lines` of `Order` | `OrderLinesItem`                                      |
| The values of the map `labels` of `Order`    | `OrderLabelsValue`                                    |
| A property of an inline object               | The name of that object, and the key: `OrderGiftCard` |

Code in another file writes `Order.OrderGift`.

### Names

A type keeps the name of its schema, with a capital first: `pet_status` is
`PetStatus`. A component is in camel case, and a constant of an enum in
capitals: `ship_to` is `shipTo`, and `in progress` is `IN_PROGRESS`. A component
that is a reserved word of Java gets a trailing underscore (`class_`). Two keys
that give one name get a number (`userId`, `userId2`). The key on the wire is
always the one of the document.

## Set up a project

1. Point `basePath` at the folder of your Java package. With a folder named
   `java` in the path (`./src/main/java/com/acme/orders`), the package is the
   folders below it: `com.acme.orders`. With none, it is the last folder.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Java wants a
   public type in a file of its name. With the default suffix the file is
   `Order.generated.java`, and `javac` refuses it.
3. On your `ObjectMapper`, turn on
   `DeserializationFeature.READ_UNKNOWN_ENUM_VALUES_USING_DEFAULT_VALUE`, and
   register `JavaTimeModule` of `jackson-datatype-jsr310` when the document has
   a `date-time` or a `date`. The client of `@skmtc/gen-java-http` does both.
4. Set `settings.formatter` to your formatter, such as `google-java-format`. The
   generator does not wrap lines.

## Limits

- A `oneOf` or an `anyOf` is `JsonNode`: the JSON as the API sent it, also with
  a discriminator. A Java type cannot be one of several types that do not know
  of each other. Read the value into the member you expect with
  `ObjectMapper.treeToValue`.
- A `null` is never written. A caller cannot send an explicit `null`, such as in
  a JSON merge patch.
- A record has one constructor, with a parameter for each component and no
  builder. A property that the document adds changes the constructor.
- An enum of numbers is `Long` or `Double`.
- A record of an object with `additionalProperties` keeps its declared
  properties only.
- A string with the format `byte` or `binary` is a `String`.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- Every type is in one package, so each name must be different in the whole
  package. A model named as a type that the generated code reads (`List`, `Map`,
  `String`, `Object`, `JsonNode`) gets the suffix `Model`: `ListModel`. These
  clashes remain. For each, give one of the two another name in the document or
  with an overlay, or change the name in a clone of the generator
  (`src/base.ts`).

  | Clash                                                 | Example                                                                              | What happens                                                                                                                                                                                                                                              |
  | ----------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Two components that give one type name                | `pet_status` beside `PetStatus`                                                      | The engine gives the second one a counter (`PetStatus2`), and keeps it in the file of the first. `javac` refuses a public type that is not in the file of its name. With `settings.generate.deduplicate` set to `"none"`, the run fails and names the two |
  | Two components whose names differ in case only        | `Pet` beside `PET`                                                                   | Both go into one file, and `javac` refuses the second. With `settings.generate.fileCase` set to `"strict"`, the run fails and names the two                                                                                                               |
  | The suffix `Model` and a component                    | `List` beside `ListModel`                                                            | The same as two components of one type name                                                                                                                                                                                                               |
  | Two inline schemas of one model that give one name    | The properties `ship_to` and `shipTo` of one object                                  | Both components have the type of the first                                                                                                                                                                                                                |
  | An inline schema and a component that its model reads | The property `gift` of `Order` beside a component `OrderGift` that `Order` refers to | Inside `Order`, the name is the inline record                                                                                                                                                                                                             |
  | A value of an enum named `undefined`                  | `["defined", "undefined"]`                                                           | The constant is `UNDEFINED2`                                                                                                                                                                                                                              |
- A record has at most 255 components, which is the limit of Java for the
  parameters of a constructor. `javac` reports an object with more properties.
- The files are UTF-8. Compile them with `-encoding UTF-8` on a JDK older
  than 18.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-jackson` copies the source into your
project. The names are in `src/base.ts`. The Java type of each schema type is
one class behind the router `toJacksonValue` in `src/Jackson.ts`, and each
annotation is one class in `src/JacksonAnnotations.ts`.
