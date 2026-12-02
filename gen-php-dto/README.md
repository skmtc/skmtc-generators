# @skmtc/gen-php-dto

A PHP class for each object of an OpenAPI document, and a backed enum for
each enum. A class reads its JSON with `fromArray` and writes it through
`JsonSerializable`. The output needs no library, and targets PHP 8.2 or
later.

```php
/**
 * An order.
 */
final readonly class Order implements JsonSerializable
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
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        return new self(
            id: $data['id'],
            status: OrderStatus::from($data['status']),
            items: array_map(static fn (mixed $item): mixed => OrderItem::fromArray($item), $data['items']),
            shippingAddress: isset($data['shippingAddress']) ? Address::fromArray($data['shippingAddress']) : null,
            notes: $data['notes'] ?? null,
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
$order = Order::fromArray(json_decode($json, true, flags: JSON_THROW_ON_ERROR));

echo json_encode($order);
```

Its style follows [openai-php/client](https://github.com/openai-php/client):
final classes with public read-only properties that the constructor
declares, a static method that makes the class from an array, and the
type of each array in a doc comment.

## What it writes

| Schema | PHP |
|---|---|
| An object with properties | `final readonly class Order implements JsonSerializable` |
| A property | A property that the constructor declares (`public string $id`), in camel case. A property that can be absent has the default `null` |
| A string with an `enum` | `enum OrderStatus: string`, with a case for each value (`case InTransit = 'in_transit';`) |
| A string, a number, an integer, a boolean | `string`, `float`, `int`, `bool` |
| A string with a format | `string` |
| An array | `array`, and `@var list<Pet>` in a doc comment |
| An object with `additionalProperties` only | `array`, and `@var array<string, T>` |
| An object with no properties | `array`, and `@var array<string, mixed>` |
| A schema with no type, a `oneOf`, an `anyOf` | `mixed` |
| A `$ref` to a class or an enum | The name of the model |

Each class and each enum is in a file of its own, named after it
(`Model/Order.php`). Every file is in the folder `Model`, which is one
namespace, so a model refers to another one with no `use` line.

### A value that can be absent

PHP has no value for "not there". A property that the document does not
require, and one that can be `null`, are both nullable:

```php
public ?string $notes = null,
```

- A property that the document does not require has the default `null`.
  `jsonSerialize` leaves it out of the JSON when it is `null`.
- A property that is required and `nullable` has no default.
  `jsonSerialize` writes it, as `null` too.
- A property that is `readOnly` or `writeOnly` is never required: one
  class serves the request and the response.
- The constructor has each property that can be absent after each one
  that cannot. PHP wants a parameter with a default after each one with
  none.

A class refers to itself, and two classes refer to each other, by name
(`public ?Category $parent = null`). PHP finds a class when the code
runs.

### A schema with no declaration

PHP has no second name for a type. A component that is a scalar, an
array, a map or a union gets no file. A property that refers to it has
its type: `tags: { $ref: Tags }` is `public ?array $tags`, with
`@var list<string>|null`.

### An inline object

PHP has no class that a property can declare in place. An inline object
with properties is a class of its own, in a file of its own
(`Model/OrderGift.php`). Its name comes from its place in the document:
the property `gift` of `Order` gives `OrderGift`.

### Names

- A class that would have the name of a keyword or of a type of PHP gets
  a trailing underscore (`List_`, `String_`), as the classes of
  `nikic/php-parser` have.
- A class named `JsonSerializable` gets the suffix `Model`: each file
  names PHP's interface of that name.
- Two keys that give one property name (`user-id` and `user_id`) get
  `userId` and `userId2`. The key in the JSON stays as the document has
  it.

## Set up a project

1. Point `basePath` at the folder that holds your PHP source, such as
   `./src`. The files go into `src/Model`.
2. Say which namespace that folder has. With no setting, the namespace is
   the name of the folder: `Model`.

   ```json
   {
     "settings": {
       "basePath": "./src",
       "generatedSuffix": "",
       "packages": [{ "rootPath": "Model", "moduleName": "Acme\\Shop\\Model" }]
     }
   }
   ```

3. Set `generatedSuffix` to `""` when Composer loads your classes by
   PSR-4, which finds the class `Order` in `Order.php`. By default the
   file is `Order.generated.php`, which a class map of Composer
   (`"autoload": { "classmap": ["src/"] }`) loads.
4. Set `settings.formatter` to your formatter, such as
   `"php-cs-fixer fix"`. The generator writes PSR-12 layout and does not
   wrap long lines.

## Limits

- A `oneOf` or an `anyOf` is `mixed`: the value as `json_decode` gave it.
  The JSON does not say which member a value is. Make the member you
  expect yourself: `Card::fromArray($order->payment)`.
- A string with a format (`date-time`, `date`, `uuid`, `byte`) is a
  `string`. Make a `DateTimeImmutable` from it where you need one.
- `OrderStatus::from` throws a `ValueError` for a value that the enum has
  no case for. A value that the API adds later fails `fromArray` until
  the classes are generated again.
- An inline enum is a `string`. Only a component that is an enum gets an
  enum. An enum of integers is an `int`.
- A class of an object with `additionalProperties` keeps its declared
  properties only.
- `fromArray` reads a key that is not there for a required property as
  PHP does: a warning, and then a `TypeError` for `null`. It does not
  check the JSON against the document.
- An empty map is written as `[]`, and not as `{}`: PHP has one type for
  a list and a map, and `json_encode` writes an empty array as a list.
- An `allOf` that keeps a `$ref` fails the run, and the message names
  the setting that makes the parser merge it
  (`settings.parse.intersections`).
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) has no declaration,
  and its type has no end. The run fails with
  `Maximum call stack size exceeded`, and the message names the model
  that refers to it. Make that component an object with a property in
  the document or with an overlay.
- Each class is in one namespace, so each name must be different in the
  whole folder. These clashes remain. For each, give one of the two
  another name in the document or with an overlay, or change the name in
  a clone of the generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | An inline object and a component | The property `gift` of `Order`, beside a component `OrderGift` | The run fails: `has two schemas for the class 'OrderGift'`, or `Registered definition mismatch`, by which of the two comes first |
  | Two inline objects | The properties `ship_to` and `shipTo` of one object | The run fails: `has two schemas for the class 'OrderShipTo'` |
  | Two components that give one class name | `Order` beside `ORDER` or `order` | The run goes on with a warning. The second class gets a number (`Order2`), and is in the file of the first (`Order.php`), where PSR-4 does not find it. `settings.generate.deduplicate: "none"` fails the run for it |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-php-dto` copies the source into your
project. The names, the folder and the kind of each declaration are in
`src/base.ts`. The PHP of each schema type is one class behind the
routers in `src/PhpDto.ts`: one router for a type, one for a doc comment,
one for the code that reads a value, and one for a declaration.
