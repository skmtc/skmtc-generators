---
type: operation
title: "Place an order."
operationId: "createOrder"
method: POST
path: "/orders"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "orders"
---

# Place an order.

Places an order for one cake or more.

`POST` `/orders`

## Security

- `OpenId` (OpenID Connect) — The sign-in of a customer.

## Cookies

**session** `string` — The session of the customer in the shop.

## Request body

**Required.**

The order to place.

[`NewOrder`](#type-NewOrder) — An order as a customer places it.

## Responses

### `201` — The order that the shop took.

[`Order`](#type-Order) — An order that the shop took.

### `4XX` — The order is not valid.

[`Problem`](#type-Problem) — Why a request failed.

## Referenced types

### <a id="type-Customer"></a>Customer

`object` — How to reach a person.
- **email** `string` email required
- **phone** `string`
- **id** `string` uuid required read-only
- **name** `string` required
- **birthday** `string` date
- **loyaltyPoints** `integer` (default: `0`)

### <a id="type-Money"></a>Money

`object` — An amount of money.
- **amount** `integer` int64 required (minimum: 0) — The amount in the smallest unit of the currency.
- **currency** [`MoneyPropertiesCurrency`](#type-Money_properties_currency) required (`EUR`, `USD`, `GBP`)

### <a id="type-Money_properties_currency"></a>MoneyPropertiesCurrency

`string` (`EUR`, `USD`, `GBP`)

### <a id="type-NewOrder"></a>NewOrder

`object` — An order as a customer places it.
- **customerId** `string` uuid required
- **items** [`OrderItem[]`](#type-OrderItem) required (min items: 1)
- **delivery** [`NewOrderPropertiesDelivery`](#type-NewOrder_properties_delivery) required
- **priority** [`Priority`](#type-Priority) (`1`, `2`, `3`) — How soon the shop bakes an order: 1 is first.
- **giftWrap** `boolean` (default: `false`)
- **notes** `string` nullable (max length: 500)

### <a id="type-NewOrder_properties_delivery"></a>NewOrderPropertiesDelivery

`union`
- [`Pickup`](#type-Pickup) — The customer comes to the shop for the order.
- [`Shipping`](#type-Shipping) — The shop sends the order to an address.

### <a id="type-Order"></a>Order

`object` — An order that the shop took.
- **id** `string` uuid required read-only
- **customer** [`Customer`](#type-Customer) required — How to reach a person.
- **items** [`OrderItem[]`](#type-OrderItem) required (min items: 1)
- **status** [`OrderStatus`](#type-OrderStatus) required (`placed`, `baking`, `ready`, `delivered`, `cancelled`) — How far an order is.
- **priority** [`Priority`](#type-Priority) (`1`, `2`, `3`) — How soon the shop bakes an order: 1 is first.
- **total** [`Money`](#type-Money) required — An amount of money.
- **delivery** [`OrderPropertiesDelivery`](#type-Order_properties_delivery) required
- **giftWrap** `boolean` (default: `false`)
- **notes** `string` nullable (max length: 500)
- **placedAt** `string` date-time required

### <a id="type-Order_properties_delivery"></a>OrderPropertiesDelivery

`union`
- [`Pickup`](#type-Pickup) — The customer comes to the shop for the order.
- [`Shipping`](#type-Shipping) — The shop sends the order to an address.

### <a id="type-OrderItem"></a>OrderItem

`object` — One cake of an order, and how many of it.
- **cakeId** `string` uuid required
- **quantity** `integer` required (minimum: 1, default: `1`)
- **message** `string` — What the shop writes on the box.

### <a id="type-OrderStatus"></a>OrderStatus

`string` (`placed`, `baking`, `ready`, `delivered`, `cancelled`) — How far an order is.

### <a id="type-Pickup"></a>Pickup

`object` — The customer comes to the shop for the order.
- **pickupAt** `string` date-time required

### <a id="type-Priority"></a>Priority

`integer` (`1`, `2`, `3`) — How soon the shop bakes an order: 1 is first.

### <a id="type-Problem"></a>Problem

`object` — Why a request failed.
- **type** `string` uri
- **title** `string` required
- **status** `integer` required (minimum: 400, maximum: 599)
- **detail** `string`
- **errors** [`ProblemPropertiesErrorsItems[]`](#type-Problem_properties_errors_items)

### <a id="type-Problem_properties_errors_items"></a>ProblemPropertiesErrorsItems

`object`
- **field** `string` required
- **message** `string` required

### <a id="type-Shipping"></a>Shipping

`object` — The shop sends the order to an address.
- **address** [`ShippingPropertiesAddress`](#type-Shipping_properties_address) required
- **courier** `string`

### <a id="type-Shipping_properties_address"></a>ShippingPropertiesAddress

`object`
- **line1** `string` required
- **line2** `string`
- **city** `string` required
- **postcode** `string` required
- **country** `string` required (min length: 2, max length: 2)