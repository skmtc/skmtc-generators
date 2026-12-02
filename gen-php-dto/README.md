# @skmtc/gen-php-dto

A PHP class for each object of an OpenAPI document, and a backed enum for each
enum. A class reads its JSON with `from` and writes it through
`\JsonSerializable`. The output needs no library, and targets PHP 8.2 or later.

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
            items: array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items']),
            shippingAddress: isset($attributes['shippingAddress']) ? Address::from($attributes['shippingAddress']) : null,
            notes: $attributes['notes'] ?? null,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'items' => $this->items,
            ...array_filter([
                'shippingAddress' => $this->shippingAddress,
                'notes' => $this->notes,
            ], static fn (mixed $value): bool => $value !== null),
        ];
    }
}
```

```php
$order = Order::from(json_decode($json, true, flags: JSON_THROW_ON_ERROR));

echo json_encode($order);
```

Its style follows [openai-php/client](https://github.com/openai-php/client):
final classes with public read-only properties that the constructor declares, a
static `from` that makes the class from an array, and the type of each array in
a doc comment. A class and an enum are read in one form: `Order::from(…)`,
`OrderStatus::from(…)`.

## What it writes

| Schema                                       | PHP                                                                                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                    | `final readonly class Order implements \JsonSerializable`                                                                           |
| A property                                   | A property that the constructor declares (`public string $id`), in camel case. A property that can be absent has the default `null` |
| A string with an `enum`                      | `enum OrderStatus: string`, with a case for each value (`case InTransit = 'in_transit';`)                                           |
| A string, a number, an integer, a boolean    | `string`, `float`, `int`, `bool`                                                                                                    |
| A string with a format                       | `string`                                                                                                                            |
| An array                                     | `array`, and `@var list<Pet>` in a doc comment                                                                                      |
| An object with `additionalProperties` only   | `array`, and `@var array<string, T>`                                                                                                |
| An object with no properties                 | `array`, and `@var array<string, mixed>`                                                                                            |
| A schema with no type, a `oneOf`, an `anyOf` | `mixed`                                                                                                                             |
| A `$ref` to a class or an enum               | The name of the model                                                                                                               |

Each class and each enum is in a file of its own, named after it
(`Model/Order.php`). Every file is in the folder `Model`, which is one
namespace, so a model refers to another one with no `use` line.

### A value that can be absent

PHP has no value for "not there". A property that the document does not require,
and one that can be `null`, are both nullable:

```php
public ?string $notes = null,
```

- A property that the document does not require has the default `null`.
  `jsonSerialize` leaves it out of the JSON when it is `null`.
- A property that is required and `nullable` has no default. `jsonSerialize`
  writes it, as `null` too.
- A property that is `readOnly` or `writeOnly` is never required: one class
  serves the request and the response.
- The constructor has each property that can be absent after each one that
  cannot. PHP wants a parameter with a default after each one with none.

A class refers to itself, and two classes refer to each other, by name
(`public ?Category $parent = null`). PHP finds a class when the code runs.

### `jsonSerialize`, and not `toArray`

The reference SDK gives each model a `toArray` that calls `toArray` of each
nested class and reads `->value` of each enum. A generated class has
`jsonSerialize` in its place. `json_encode` then writes each nested class and
each case of an enum by its own rule, at any depth, so the class holds its
values as they are.

### A schema with no declaration

PHP has no second name for a type. A component that is a scalar, an array, a map
or a union gets no file. A property that refers to it has its type:
`tags: { $ref: Tags }` is `public ?array $tags`, with `@var list<string>|null`.

### An inline object

PHP has no class that a property can declare in place. An inline object with
properties is a class of its own, in a file of its own (`Model/OrderGift.php`).
It takes the name of its parent first:

| Inline object                                         | Class              |
| ----------------------------------------------------- | ------------------ |
| The property `gift` of `Order`                        | `OrderGift`        |
| The items of the property `lines` of `Order`          | `OrderLinesItem`   |
| The values of the map `labels` of `Order`             | `OrderLabelsValue` |
| The items of the component `Lines`, which is an array | `LinesItem`        |

### Names

- A class that would have the name of a keyword or of a type of PHP gets a
  trailing underscore (`List_`, `String_`), as the classes of `nikic/php-parser`
  have.
- A class can have the name `JsonSerializable`: each file names PHP's interface
  by its full name, `\JsonSerializable`.
- Two keys that give one property name (`user-id` and `user_id`) get `userId`
  and `userId2`. The key in the JSON stays as the document has it.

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
4. Set `settings.formatter` to your formatter, such as `"php-cs-fixer fix"`. The
   generator writes PSR-12 layout and does not wrap long lines.

## Limits

- A `oneOf` or an `anyOf` is `mixed`: the value as `json_decode` gave it. The
  JSON does not say which member a value is. Make the member you expect
  yourself: `Card::from($order->payment)`.
- A string with a format (`date-time`, `date`, `uuid`, `byte`) is a `string`.
  Make a `DateTimeImmutable` from it where you need one.
- An `integer` that the API sends as `1.0` fails `from` with a `TypeError`: each
  file has `declare(strict_types=1)`.
- `OrderStatus::from` throws a `ValueError` for a value that the enum has no
  case for. A value that the API adds later fails `from` until the classes are
  generated again.
- An inline enum is a `string`. Only a component that is an enum gets an enum.
  An enum of integers is an `int`.
- A class of an object with `additionalProperties` keeps its declared properties
  only.
- `from` reads a key that is not there for a required property as PHP does: a
  warning, and then a `TypeError` for `null`. It does not check the JSON against
  the document.
- An empty map, and a class with optional properties only and none set, are
  written as `[]`, and not as `{}`: PHP has one type for a list and a map, and
  `json_encode` writes an empty array as a list.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) has no declaration, and its
  type has no end. The run fails, and the message names the `$ref` and the
  component. Make that component an object with a property, in the document or
  with an overlay. A cycle of two or more such components is not found: the run
  then fails with `Maximum call stack size exceeded`.
- Each class is in one namespace, so each name must be different in the whole
  folder. These clashes remain. For each, give one of the two another name in
  the document or with an overlay, or change the name in a clone of the
  generator (`src/base.ts`).

  | Clash                                   | Example                                                                  | What happens                                                                                                                                                                                                         |
  | --------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | An inline object and a component        | The property `amount` of `Transfer`, beside a component `TransferAmount` | The run fails: `has two schemas for the class 'TransferAmount'`, or `Registered definition mismatch`, by which of the two comes first. 6 of 119 real documents have such a pair                                      |
  | Two inline objects                      | The properties `ship_to` and `shipTo` of one object                      | The run fails: `has two schemas for the class 'OrderShipTo'`                                                                                                                                                         |
  | Two components that give one class name | `Order` beside `ORDER` or `order`                                        | The run goes on with a warning. The second class gets a number (`Order2`), and is in the file of the first (`Order.php`), where PSR-4 does not find it. `settings.generate.deduplicate: "none"` fails the run for it |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-php-dto` copies the source into your
project. The names, the folder and the rule for which schema has a declaration
are in `src/base.ts`. The PHP of each schema type is one class behind the two
routers in `src/PhpDto.ts`: `toPhpDtoValue` for a schema where it is used, and
`toPhpDtoModelValue` for a declaration. The class of a schema type has the PHP
type, the type in a doc comment (`doc`) and the code that reads a value
(`read`).

Another generator writes the type of a schema with the same router:

```ts
import { toPhpDtoValue } from '@skmtc/gen-php-dto'

const value = toPhpDtoValue({
  context,
  destinationPath,
  schema,
  required: true,
  // The value as `json_decode` gave it.
  expression: new PhpVariable('data'),
  // The name of the class of an inline object.
  inlineName: new PhpName('CreateApiPetsResponse'),
})`${value}` // Pet
  `${value.read}` // Pet::from($data)
```
