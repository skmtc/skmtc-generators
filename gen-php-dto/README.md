# @skmtc/gen-php-dto

A PHP class for each object of an OpenAPI document, and a backed enum for each
component that is an enum. A class reads its JSON with `from` and writes it
through `\JsonSerializable`. The output needs no library. It needs PHP 8.2 or
later.

```php
/**
 * An order.
 */
final readonly class Order implements \JsonSerializable
{
    public function __construct(
        /**
         * The id of the order.
         */
        public string $id,
        public OrderStatus $status,
        /**
         * @var list<OrderItem>
         */
        public array $items,
        public ?Address $shippingAddress = null,
        public ?string $notes = null,
    ) {
    }

    /**
     * @param array<string, mixed> $attributes
     */
    public static function from(array $attributes): self
    {
        return new self(
            id: $attributes['id'],
            status: OrderStatus::from($attributes['status']),
            items: array_values(array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items'])),
            shippingAddress: isset($attributes['shippingAddress']) ? Address::from($attributes['shippingAddress']) : null,
            notes: $attributes['notes'] ?? null,
        );
    }

    public function jsonSerialize(): \stdClass
    {
        return (object) array_replace([
            'id' => $this->id,
            'status' => $this->status,
            'items' => $this->items,
        ], array_filter([
            'shippingAddress' => $this->shippingAddress,
            'notes' => $this->notes,
        ], static fn (mixed $value): bool => $value !== null));
    }
}
```

```php
$order = Order::from(json_decode($json, true, flags: JSON_THROW_ON_ERROR));

echo json_encode($order);
```

Its style follows [openai-php/client](https://github.com/openai-php/client):

- Each class is final, and the constructor declares its public read-only
  properties.
- A static `from` makes the class from an array.
- A doc comment has the type of each array.

You read a class and an enum in one form: `Order::from(…)`,
`OrderStatus::from(…)`.

## What it writes

| Schema                                                   | PHP                                                                                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                                | `final readonly class Order implements \JsonSerializable`                                                                           |
| A property                                               | A property that the constructor declares (`public string $id`), in camel case. A property that can be absent has the default `null` |
| `additionalProperties` beside properties                 | One more property, `public array $additionalProperties = []`, which holds each key that is not a declared property                  |
| A component that is a string with an `enum`              | `enum OrderStatus: string`, with a case for each value (`case InTransit = 'in_transit';`)                                           |
| A component that is an integer with an `enum`            | `enum Level: int`, with a case for each value (`case Value1 = 1;`, `case ValueMinus1 = -1;`)                                        |
| A string, a number, an integer, a boolean                | `string`, `float`, `int`, `bool`                                                                                                    |
| A string with a format                                   | `string`                                                                                                                            |
| An array                                                 | `array`, and `@var list<Pet>` in a doc comment                                                                                      |
| An object with `additionalProperties` only               | `array`, and `@var array<string, T>`                                                                                                |
| An object with no properties                             | `array`, and `@var array<string, mixed>`                                                                                            |
| A `oneOf` or an `anyOf` with a discriminator, of classes | The union of the classes (`Cat\|Dog`), read with a `match` on the discriminator                                                     |
| A `oneOf` or an `anyOf` of strings, numbers and booleans | The union of their types (`string\|int`)                                                                                            |
| A schema with no type, and each other `oneOf` or `anyOf` | `mixed`                                                                                                                             |
| A `$ref` to a class or an enum                           | The name of the model                                                                                                               |

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: `array<string, mixed>`.

Each class and each enum is in a file of its own, named after it
(`Model/Order.php`). Every file is in the folder `Model`, which is one
namespace, so a model refers to another one with no `use` line.

### A value that can be absent

PHP has no value for "not there". A property that is not in `required`, and one
that can be `null`, are both nullable:

```php
public ?string $notes = null,
```

- A property that is not in `required` has the default `null`. `from` reads it
  with `?? null`. `jsonSerialize` leaves it out of the JSON when it is `null`.
- A property that is in `required` and is `nullable` has no default. `from`
  reads its key as it is, as the reference SDK does. `jsonSerialize` writes it,
  as `null` too.
- A property that is `readOnly` or `writeOnly` always has the default `null`:
  one class serves the request and the response.
- The constructor has each property that can be absent after each one that
  cannot. PHP wants a parameter with a default after each one with none.

A class refers to itself, and two classes refer to each other, by name
(`public ?Category $parent = null`). PHP finds a class when the code runs.

### `jsonSerialize`, and not `toArray`

The reference SDK gives each model a `toArray` that calls `toArray` of each
nested class and reads `->value` of each enum. A generated class has
`jsonSerialize` in its place. `json_encode` then writes each nested class and
each case of an enum by its own rule, at any depth. Thus the class holds its
values as they are.

`jsonSerialize` gives an object (`\stdClass`), and not an array. `json_encode`
writes an empty PHP array as `[]`. A class with no value to write, and a
property that is an empty map, are thus `{}`.

### A union

A `oneOf` or an `anyOf` has one of three forms.

- **A discriminator, and each member a `$ref` to a class.** The type is the
  union of the classes. `from` reads the discriminator and makes the class:

  ```php
  pet: match ($attributes['pet']['kind'] ?? null) {
      'cat' => Cat::from($attributes['pet']),
      'dog' => Dog::from($attributes['pet']),
      default => throw new \UnexpectedValueException('Unknown kind'),
  },
  ```

  The values come from the `mapping` of the discriminator. A member that the
  `mapping` does not name has the values that it allows for the property
  itself (`kind: { enum: ['cat'] }`). A member with neither has the name of
  its schema as its value. For an inline member that name is the one that
  the parser gives it (`Pet_oneOf_0`), which no JSON has: give such a member
  an `enum` for the property, or a key in `mapping`.
- **Each member a string, a number, an integer or a boolean.** The type is the
  union of their PHP types (`string|int`). `json_decode` gives each one in its
  PHP form, so `from` reads the value as it is.
- **Each other union.** The type is `mixed`: the JSON does not say which member
  a value is. Make the member you expect yourself:
  `Card::from($order->payment)`.

### A schema with no declaration

PHP has no second name for a type. A component that is a scalar, an array, a map
or a union gets no file. A property that refers to it has its type:
`tags: { $ref: Tags }` is `public ?array $tags`, with `@var list<string>|null`.

A component that is only a `$ref` to another component gets no file too. A
property that refers to it has the type of the target, so the two names are one
class.

### An inline object

PHP has no class that a property can declare in place. The parser of Skmtc
makes each inline object, union and intersection a component. It does the same
for each inline enum of two values or more. The place of the schema then has a
`$ref` to that component. The generator writes such a component as it writes
all components. An object with properties is a class in a file of its own
(`Model/OrderPropertiesGift.php`). An enum is a backed enum in a file of its
own. A union and a map get no file.

The name comes from the place of the schema:

| Inline object                                         | Class                                       |
| ----------------------------------------------------- | ------------------------------------------- |
| The property `gift` of `Order`                        | `OrderPropertiesGift`                       |
| The items of the property `lines` of `Order`          | `OrderPropertiesLinesItems`                 |
| The values of the map `labels` of `Order`             | `OrderPropertiesLabelsAdditionalProperties` |
| The other keys of `Order`                             | `OrderAdditionalProperties`                 |
| The second member of the union `owner` of `Pet`       | `PetPropertiesOwnerOneOf1`                  |
| The items of the component `Lines`, which is an array | `LinesItems`                                |
| The enum of the property `mode` of `Settings`         | `SettingsPropertiesMode`                    |

The number of a union member is its place in the document, from 0, and a `null`
member counts. The name has `Merged` before the number
(`PetPropertiesOwnerOneOfMerged1`) when a keyword next to the `oneOf` changes
the member, such as `required`, or when the member is an inline `allOf` that the
parser merges.

An inline enum of one value stays a `string` or an `int`.

### Names

- A class cannot have the name of a keyword or of a type of PHP. Such a class
  gets an underscore at its end (`List_`, `String_`), as the classes of
  `nikic/php-parser` have.
- A class can have the name `JsonSerializable`: each file names PHP's interface
  by its full name, `\JsonSerializable`.
- Two keys that give one property name (`user-id` and `user_id`) get `userId`
  and `userId2`. The key in the JSON stays as the document has it.
- A declared property with the name `additionalProperties` keeps that name. The
  property for the other keys is then `additionalProperties2`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/Model/Cake.php`:

```php
<?php

// Code generated by Skmtc. DO NOT EDIT.

declare(strict_types=1);

namespace Acme\Shop\Model;

/**
 * A cake that the shop sells.
 */
final readonly class Cake implements \JsonSerializable
{
    public function __construct(
        public string $name,
        public Flavor $flavor,
        public Money $price,
        public int $layers,
        public ?string $id = null,
        /**
         * The stock number of the cake.
         */
        public ?string $sku = null,
        public ?bool $vegan = null,
        public ?float $rating = null,
        /**
         * @var list<string>|null
         */
        public ?array $tags = null,
        public Topper|Inscription|null $decoration = null,
        /**
         * @var array<string, float>|null
         */
        public ?array $nutrition = null,
        /**
         * Notes for the bakers. The shop does not send them back.
         */
        public ?string $recipeNotes = null,
        /**
         * Use `tags`.
         */
        public ?string $shape = null,
        public ?string $retiredAt = null,
        public ?string $createdAt = null,
    ) {
    }

    /**
     * @param array<string, mixed> $attributes
     */
    public static function from(array $attributes): self
    {
        return new self(
            id: $attributes['id'] ?? null,
            name: $attributes['name'],
            sku: $attributes['sku'] ?? null,
            flavor: Flavor::from($attributes['flavor']),
            price: Money::from($attributes['price']),
            layers: $attributes['layers'],
            vegan: $attributes['vegan'] ?? null,
            rating: $attributes['rating'] ?? null,
            tags: $attributes['tags'] ?? null,
            decoration: isset($attributes['decoration']) ? match ($attributes['decoration']['kind'] ?? null) {
                'topper' => Topper::from($attributes['decoration']),
                'inscription' => Inscription::from($attributes['decoration']),
                default => throw new \UnexpectedValueException('Unknown kind'),
            } : null,
            nutrition: $attributes['nutrition'] ?? null,
            recipeNotes: $attributes['recipeNotes'] ?? null,
            shape: $attributes['shape'] ?? null,
            retiredAt: $attributes['retiredAt'] ?? null,
            createdAt: $attributes['createdAt'] ?? null,
        );
    }

    public function jsonSerialize(): \stdClass
    {
        return (object) array_replace([
            'name' => $this->name,
            'flavor' => $this->flavor,
            'price' => $this->price,
            'layers' => $this->layers,
        ], array_filter([
            'id' => $this->id,
            'sku' => $this->sku,
            'vegan' => $this->vegan,
            'rating' => $this->rating,
            'tags' => $this->tags,
            'decoration' => $this->decoration,
            'nutrition' => isset($this->nutrition) ? (object) $this->nutrition : null,
            'recipeNotes' => $this->recipeNotes,
            'shape' => $this->shape,
            'retiredAt' => $this->retiredAt,
            'createdAt' => $this->createdAt,
        ], static fn (mixed $value): bool => $value !== null));
    }
}
```

`src/Model/Order.php`:

```php
<?php

// Code generated by Skmtc. DO NOT EDIT.

declare(strict_types=1);

namespace Acme\Shop\Model;

/**
 * An order that the shop took.
 */
final readonly class Order implements \JsonSerializable
{
    public function __construct(
        public Customer $customer,
        /**
         * @var list<OrderItem>
         */
        public array $items,
        public OrderStatus $status,
        public Money $total,
        public mixed $delivery,
        public string $placedAt,
        public ?string $id = null,
        public ?Priority $priority = null,
        public ?bool $giftWrap = null,
        public ?string $notes = null,
    ) {
    }

    /**
     * @param array<string, mixed> $attributes
     */
    public static function from(array $attributes): self
    {
        return new self(
            id: $attributes['id'] ?? null,
            customer: Customer::from($attributes['customer']),
            items: array_values(array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items'])),
            status: OrderStatus::from($attributes['status']),
            priority: isset($attributes['priority']) ? Priority::from($attributes['priority']) : null,
            total: Money::from($attributes['total']),
            delivery: $attributes['delivery'],
            giftWrap: $attributes['giftWrap'] ?? null,
            notes: $attributes['notes'] ?? null,
            placedAt: $attributes['placedAt'],
        );
    }

    public function jsonSerialize(): \stdClass
    {
        return (object) array_replace([
            'customer' => $this->customer,
            'items' => $this->items,
            'status' => $this->status,
            'total' => $this->total,
            'delivery' => $this->delivery,
            'placedAt' => $this->placedAt,
        ], array_filter([
            'id' => $this->id,
            'priority' => $this->priority,
            'giftWrap' => $this->giftWrap,
            'notes' => $this->notes,
        ], static fn (mixed $value): bool => $value !== null));
    }
}
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-php-dto/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-php-dto)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder that holds your PHP source, such as `./src`.
   The files go into `src/Model`.
2. Say which namespace that folder has. With no setting, the namespace is the
   name of the folder: `Model`.

   ```json
   {
     "settings": {
       "basePath": "./src",
       "generatedSuffix": "",
       "packages": [{ "rootPath": "Model", "moduleName": "Acme\\Shop\\Model" }]
     }
   }
   ```

3. Set `generatedSuffix` to `""` when Composer loads your classes by PSR-4,
   which finds the class `Order` in `Order.php`. By default the file is
   `Order.generated.php`, which a class map of Composer
   (`"autoload": { "classmap": ["src/"] }`) loads.
4. Skmtc has no formatter for PHP. To format the output, run your formatter on
   it after `skmtc generate`, for example `php-cs-fixer fix`. The generator
   writes PSR-12 layout and does not wrap long lines.

## Limits

- A union with no discriminator whose members are not all scalars is `mixed`. A
  union with a discriminator is `mixed` too when one member is not a `$ref` to a
  class.
- A string with a format (`date-time`, `date`, `uuid`, `byte`) is a `string`.
  Make a `DateTimeImmutable` from it where you need one.
- An `integer` that the API sends as `1.0` fails `from` with a `TypeError`: each
  file has `declare(strict_types=1)`.
- `OrderStatus::from` throws a `ValueError` for a value that the enum has no
  case for. A value that the API adds later fails `from` until you run the
  generator again.
- `from` does not check the JSON against the document. For a key in `required`
  that is not there, PHP gives a warning, and then a `TypeError` for `null`.
- `json_encode` writes an empty map inside an array or inside another map as
  `[]`, and not as `{}`. Only a map that is a property, and the class itself,
  are objects.
- A property that can be absent loses its key in `jsonSerialize` when the key is
  a number (`"200"`). The key is then `"0"`.
- An `allOf` that keeps a `$ref` fails the run. The message names the setting
  that makes the parser merge it (`settings.parse.intersections`).
- A component can be an array or a map of itself:
  `Tree: { type: array, items: { $ref: Tree } }`. It has no declaration, and its
  type has no end. The `$ref` back to it is `mixed`, so the type is
  `list<mixed>`. Two or more such components that refer to each other get the
  same type.
- Each class is in one namespace, so each name must be different in the whole
  folder. This clash remains: two components that give one class name, such as
  `Order` beside `ORDER` or `order`. The run goes on with a warning. The second
  class gets a number (`Order2`), and a file of that name (`Order2.php`), so
  PSR-4 finds it.
  `settings.generate.deduplicate: "none"` fails the run for it. Give one of the
  two another name in the document or with an overlay. Or change the name in a
  clone of the generator (`src/base.ts`).
- Two models whose class names differ in case only, such as `Pet` beside `PET`,
  go into one file, and PHP stops with `Cannot redeclare class`. Give one of
  the two another name, as for the clash above.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-php-dto` copies the source into your
project.

- `src/base.ts` has each name, the folder, and the rule that says which schema
  has a declaration (`toPhpDtoDeclarationValue`).
- `src/PhpDto.ts` has the router, `toPhpDtoValue`. It gives one class for each
  schema type.
- The class of a schema type renders the PHP type. It also has three parts:
  - `doc`: the type in a doc comment.
  - `read`: the code that reads a value.
  - `write`: the code that writes a value.

Another generator writes the type of a schema with the same router:

<!-- deno-fmt-ignore -->
```ts
import { toPhpDtoValue } from '@skmtc/gen-php-dto'

const value = toPhpDtoValue({
  context,
  destinationPath,
  schema,
  required: true,
  // The value as `json_decode` gave it.
  expression: new PhpVariable('data'),
})

String(value) // Pet
String(value.read) // Pet::from($data)
```

The router stops the run for an object with properties that has no `$ref`. PHP
can write a class only by its name. The parser gives a `$ref` to each object of
the document.
