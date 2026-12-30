# @skmtc/gen-java-jackson

A Java record for each schema of an OpenAPI document.
[Jackson](https://github.com/FasterXML/jackson) reads and writes each record.
The output needs `jackson-databind` 2.18 or later, and Java 17 or later.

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
  @JsonProperty("gift") OrderPropertiesGift gift
) {}
```

Its style is that of
[line-bot-sdk-java](https://github.com/line/line-bot-sdk-java), the official
Java SDK of LINE. Each file has one public type. Data is a record. The key on
the wire is in an annotation. A value that is absent is `null`.

## What it writes

| Schema                                                        | Java                                                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| An object with properties                                     | `public record Order(…) {}`                                                                                   |
| A property                                                    | A component with `@JsonProperty`                                                                              |
| An object with properties and `additionalProperties`          | A record with a last component `Map<String, T> additionalProperties`                                          |
| A string with an `enum`                                       | `public enum OrderStatus { … }`, with a constant for each value (`PENDING`) and the constant `UNDEFINED` last |
| A string, a number, an integer, a boolean                     | `String`, `Double`, `Long`, `Boolean`. The formats `float` and `int32` give `Float` and `Integer`             |
| A string with the format `date-time`, `date`, `uuid` or `uri` | `OffsetDateTime`, `LocalDate`, `UUID`, `URI`                                                                  |
| An array                                                      | `List<Pet>`                                                                                                   |
| An object with `additionalProperties` only                    | A record with the one component `Map<String, T> value`                                                        |
| An object with no properties, a schema with no type           | A record with the one component `Map<String, Object> value`, `Object`                                         |
| A `oneOf` with a discriminator                                | `public sealed interface Pet permits Cat, Dog, Pet.Unknown { … }`                                             |
| Any other `oneOf`, and an `anyOf`                             | A record with the one component `JsonNode value`                                                              |
| A `$ref`                                                      | The name of the model                                                                                         |
| An inline object, enum, map or union                          | A model in a file of its own, with a name from its place: `OrderPropertiesGift`                               |
| A description                                                 | A doc comment above the declaration. A record describes each property with `@param`                           |

Each model is in a file of its name (`Order.java`), and every file is in one
folder. The files of one folder are one Java package, so a model refers to
another one with no import.

### A value that can be absent

Every type of a component is a class, so each can be `null`, and `null` is the
absent value. A number is `Long` and not `long`: `0` is a value that an API can
send.

A record leaves a component that is `null` out of the JSON it writes. A required
property and an optional property have the same form. A record does not refuse a
`null` in a required component.

A required property that is nullable has no absent value. The record writes its
`null`:

```java
@JsonInclude(JsonInclude.Include.ALWAYS) @JsonProperty("nickname") String nickname
```

### An object with other properties

When a schema has properties and `additionalProperties`, the last component of
the record is a map. Jackson reads each key that has no component into the map.
It writes each entry of the map as a property of the object.

```java
public record OrderItem(
  @JsonProperty("sku") String sku,
  @JsonAnySetter @JsonAnyGetter Map<String, Long> additionalProperties
) {}
```

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: `Map<String, Object>`, with or without properties.

### An enum

```java
public enum OrderStatus {
  @JsonProperty("pending") PENDING,
  @JsonProperty("in progress") IN_PROGRESS,
  @JsonEnumDefaultValue UNDEFINED
}
```

Jackson writes a constant as the value in its annotation, and reads one from it.
Turn on `READ_UNKNOWN_ENUM_VALUES_USING_DEFAULT_VALUE` on the `ObjectMapper`.
Jackson then reads a value that the enum does not know as `UNDEFINED`. A value
that the API adds later does not stop the read. Without that setting, such a
value is an error.

### A union with a discriminator

A `oneOf` with a discriminator is a sealed interface. The record of each member
implements it.

```java
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind", defaultImpl = Pet.Unknown.class)
@JsonSubTypes({@JsonSubTypes.Type(value = Cat.class, name = "cat"), @JsonSubTypes.Type(value = Dog.class, name = "dog")})
public sealed interface Pet permits Cat, Dog, Pet.Unknown {
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Unknown() implements Pet {}
}

@JsonTypeName("cat")
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Cat(
  @JsonProperty("indoor") Boolean indoor
) implements Pet {}
```

- Jackson reads the discriminator and makes the record of its value.
- A record of a member has no component for the discriminator. Jackson writes
  the discriminator from `@JsonTypeName`.
- Jackson reads a value that the interface has no type for as `Pet.Unknown`. A
  member that the API adds later does not stop the read.
- With Java 21, a `switch` over the interface is complete with a case for each
  record.

A union is a sealed interface when all of these are true:

- The discriminator alone picks the member of a value. Each member requires the
  discriminator and allows only string values for it, and no two members share a
  value.
- Each member allows one value for the discriminator.
- No member is in a sealed union earlier in the document that has another
  property as its discriminator. Jackson writes one discriminator for a record.

A record in two sealed unions implements both: `implements Pet, Guest`.

Any other union is a record with the one component `JsonNode value`.

### A model that is not an object, an enum or a sealed union

Java has no alias. A model that is an array, a map, a scalar or a `JsonNode`
union is a record with the one component `value`. Jackson reads and writes the
record as the JSON of that component:

```java
public record Tags(
  @JsonValue List<String> value
) {
  @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
  public Tags {}
}
```

Jackson writes `new Tags(List.of("a", "b"))` as `["a", "b"]`.

### A model that is a `$ref`

The parser reads a model that is one `$ref` as the schema of its target. A model
`Animal` that is `{ $ref: Client }` is thus a record with the components of
`Client`. `Animal` and `Client` are two types, and Java does not convert one to
the other.

When the target is a `$ref` too, the model is a record with the one component
`value`. The type of `value` is the model at the end of the references.

### An inline object, enum, map or union

The parser makes each inline object, union and map a model, and each inline
enum of two values or more. The model has a name from its place in the document,
and a file of that name:

| Place                                        | Name                                          |
| -------------------------------------------- | --------------------------------------------- |
| The property `gift` of `Order`               | `OrderPropertiesGift`, in its own file        |
| The items of the property `lines` of `Order` | `OrderPropertiesLinesItems`                   |
| The values of the map `labels` of `Order`    | `OrderPropertiesLabelsAdditionalProperties`   |
| A property of an inline object               | The name of that object and the key           |

The map `labels` is a model too: `OrderPropertiesLabels`, a record with the one
component `Map<String, OrderPropertiesLabelsAdditionalProperties> value`.

An enum of one value stays in its place, and is its scalar: `String`.

### Names

A type keeps the name of its schema, with a capital first: `pet_status` is
`PetStatus`. A component is in camel case, and a constant of an enum is in
capitals: `ship_to` is `shipTo`, and `in progress` is `IN_PROGRESS`. A component
that is a reserved word of Java gets an underscore at its end (`class_`). Two
keys that give one name get a number (`userId`, `userId2`). The key on the wire
is always the key of the document.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`orders/Cake.java`:

```java
// Code generated by Skmtc. DO NOT EDIT.

package orders;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * A cake that the shop sells.
 *
 * @param sku The stock number of the cake.
 * @param recipeNotes Notes for the bakers. The shop does not send them back.
 * @param shape Use `tags`.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Cake(
  @JsonProperty("id") UUID id,
  @JsonProperty("name") String name,
  @JsonProperty("sku") String sku,
  @JsonProperty("flavor") Flavor flavor,
  @JsonProperty("price") Money price,
  @JsonProperty("layers") Long layers,
  @JsonProperty("vegan") Boolean vegan,
  @JsonProperty("rating") Float rating,
  @JsonProperty("tags") List<String> tags,
  @JsonProperty("decoration") Decoration decoration,
  @JsonProperty("nutrition") CakePropertiesNutrition nutrition,
  @JsonProperty("recipeNotes") String recipeNotes,
  @JsonProperty("shape") String shape,
  @JsonProperty("retiredAt") OffsetDateTime retiredAt,
  @JsonProperty("createdAt") OffsetDateTime createdAt
) {}
```

`orders/Order.java`:

```java
// Code generated by Skmtc. DO NOT EDIT.

package orders;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * An order that the shop took.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Order(
  @JsonProperty("id") UUID id,
  @JsonProperty("customer") Customer customer,
  @JsonProperty("items") List<OrderItem> items,
  @JsonProperty("status") OrderStatus status,
  @JsonProperty("priority") Priority priority,
  @JsonProperty("total") Money total,
  @JsonProperty("delivery") OrderPropertiesDelivery delivery,
  @JsonProperty("giftWrap") Boolean giftWrap,
  @JsonProperty("notes") String notes,
  @JsonProperty("placedAt") OffsetDateTime placedAt
) {}
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-java-jackson/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-java-jackson)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Java package. With a folder named
   `java` in the path (`./src/main/java/com/acme/orders`), the package is the
   folders below it: `com.acme.orders`. With none, it is the last folder.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Java wants a
   public type in a file of its name. With the default suffix the file is
   `Order.generated.java`, and `javac` refuses it.
3. On your `ObjectMapper`, turn on
   `DeserializationFeature.READ_UNKNOWN_ENUM_VALUES_USING_DEFAULT_VALUE`.
4. Register `JavaTimeModule` of `jackson-datatype-jsr310` when the document has
   a `date-time` or a `date`. The client of `@skmtc/gen-java-http` does steps 3
   and 4.
5. Skmtc has no formatter for Java. To format the output, run your formatter on
   it after `skmtc generate`, for example `google-java-format`. The generator
   does not wrap lines.

## Limits

- A `oneOf` with no discriminator and an `anyOf` are `JsonNode`: the JSON as the
  API sent it.
- Read a `JsonNode` into the member you expect with `ObjectMapper.treeToValue`.
- A record does not write the `null` of an optional property. A caller cannot
  send that `null`, such as in a JSON merge patch.
- A record has one constructor, with a parameter for each component and no
  builder. A property that the document adds changes the constructor.
- An enum of numbers is `Long` or `Double`.
- A string with the format `byte` or `binary` is a `String`.
- An `allOf` that keeps a `$ref` fails the run. The message names the setting
  that makes the parser merge it (`settings.parse.intersections`).
- A model that is a member of a sealed union has no component for the
  discriminator. This is also true where code reads the model alone.
- Every type is in one package, so each name must be different in the whole
  package.
- A model named as a type that the generated code reads gets the suffix `Model`.
  `List` is `ListModel`.
- The clashes in the table below remain. For each, change one of the two names
  in the document or with an overlay. Or change the name in a clone of the
  generator (`src/base.ts`).

  | Clash                                          | Example                                                                                         | What happens                                                                                                                                                                                                                 |
  | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Two components that give one type name         | `pet_status` beside `PetStatus`                                                                 | The engine gives the second one a counter and a file of its name (`PetStatus2` in `PetStatus2.java`), with a `DUPLICATE_NAME` warning. With `settings.generate.deduplicate` set to `"none"`, the run fails and names the two |
  | Two components whose names differ in case only | `Pet` beside `PET`                                                                              | Both go into one file, and `javac` refuses the second. With `settings.generate.fileCase` set to `"strict"`, the run fails and names the two                                                                                  |
  | A name with a counter and a component          | `PetStatus` and `pet_status` beside `PETSTATUS2`                                                | The second model is `PetStatus2`. Its file and the file of `PETSTATUS2` differ in case only, so the row above applies                                                                                                        |
  | A name with a counter and an inline object     | `PetStatus` and `pet_status`, and a model with a property `petStatus2` that is an inline object | The nested record can get the name `PetStatus2`. A `$ref` to `pet_status` in that file then reads the nested record. Give one of the two components another name                                                             |
  | The suffix `Model` and a component             | `List` beside `ListModel`                                                                       | The same as two components of one type name                                                                                                                                                                                  |
  | A value of an enum named `undefined`           | `["defined", "undefined"]`                                                                      | The constant is `UNDEFINED2`                                                                                                                                                                                                 |
- A record has at most 255 components, which is the limit of Java for the
  parameters of a constructor. `javac` reports an object with more properties.
- The files are UTF-8. Compile them with `-encoding UTF-8` on a JDK older
  than 18.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-jackson` copies the source into your
project. The names are in `src/base.ts`. The Java type of each schema type is
one class behind the router `toJacksonValue` in `src/Jackson.ts`. Each
annotation is one class in `src/JacksonAnnotations.ts`.
