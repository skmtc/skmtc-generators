<?php

// Reads a JSON document into the generated classes and writes it back.
// `checkPhp` runs this file after it loaded each generated file.

declare(strict_types=1);

use Acme\Shop\Model\Address;
use Acme\Shop\Model\Category;
use Acme\Shop\Model\Order;
use Acme\Shop\Model\OrderStatus;
use Acme\Shop\Model\Team;

/**
 * @param class-string $class
 */
function assertRoundTrip(string $class, string $json): object
{
    $data = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
    $model = $class::from($data);
    $written = json_decode(json_encode($model, JSON_THROW_ON_ERROR), true, flags: JSON_THROW_ON_ERROR);

    if ($written != $data) {
        throw new RuntimeException($class . ' wrote ' . json_encode($written) . ' for ' . $json);
    }

    return $model;
}

$order = assertRoundTrip(Order::class, <<<'JSON'
{
    "id": "o-1",
    "status": "in_transit",
    "items": [{"sku": "a", "quantity": 2}, {"sku": "b", "quantity": 1, "unit-price": 9.5}],
    "total": 10,
    "coupon": null,
    "shippingAddress": {"line1": "1 Main St", "line2": null, "city": "Oslo", "class": "home"},
    "tags": ["gift", "fragile"],
    "metadata": {"source": "web"},
    "history": ["pending", "in_transit"],
    "gift": {"wrap": true},
    "payment": {"kind": "card", "last4": "4242"},
    "pickup": {"line1": "2 Side St", "line2": null, "city": "Oslo"},
    "extra": [1, "two"]
}
JSON);

assert($order instanceof Order);

if ($order->status !== OrderStatus::InTransit || !$order->shippingAddress instanceof Address) {
    throw new RuntimeException('The order was not read into its classes');
}

if ($order->items[1]->unitPrice !== 9.5 || $order->history[0] !== OrderStatus::Pending) {
    throw new RuntimeException('The items of the order were not read into their classes');
}

if ($order->billingAddress !== null || $order->coupon !== null) {
    throw new RuntimeException('An absent value is not null');
}

$category = assertRoundTrip(Category::class, <<<'JSON'
{"name": "a", "parent": {"name": "root"}, "children": [{"name": "b", "children": []}]}
JSON);

assert($category instanceof Category);

if (!$category->children[0] instanceof Category || $category->parent?->name !== 'root') {
    throw new RuntimeException('A model that holds itself was not read');
}

$team = assertRoundTrip(Team::class, <<<'JSON'
{"byRole": {"lead": [{"name": "Ada", "team": {}}]}}
JSON);

assert($team instanceof Team);

if ($team->byRole['lead'][0]->name !== 'Ada') {
    throw new RuntimeException('The values of a map were not read into their classes');
}

try {
    Order::from(['id' => 'o-2', 'status' => 'lost', 'items' => [], 'total' => 1.0, 'coupon' => null]);
    throw new RuntimeException('A value that the enum does not have was read');
} catch (ValueError) {
    // `from` refuses a value that the enum has no case for.
}
