---
type: operation
title: "List the cakes."
operationId: "listCakes"
method: GET
path: "/cakes"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# List the cakes.

Lists the cakes of the shop, one page at a time.

`GET` `/cakes`

## Security

- `ApiKey` (API key in header `X-Api-Key`) — The key of the shop.

## Query parameters

**flavor** [`Flavor`](#type-Flavor) (`chocolate`, `vanilla`, `lemon`, `carrot`, `red-velvet`) — Only cakes of this flavor.

**vegan** `boolean` — Only vegan cakes, or only the others.

**tags** `string[]` — Only cakes with each of these tags, with a comma between them.

_not exploded_

**limit** `integer` (minimum: 1, maximum: 100, default: `20`) — How many cakes a page has.

**cursor** `string` — The cursor of the page, from the page before it.

## Headers

**X-Request-Id** `string` uuid — An id that the shop writes to its logs.

## Responses

### `200` — A page of cakes.

[`CakePage`](#type-CakePage) — One page of cakes.

**Headers**

- **X-Rate-Limit-Remaining** `integer` — How many requests are left in this minute.

```json
{
  "items": [
    {
      "name": "Black Forest"
    }
  ]
}
```

### `default` — The request failed.

[`Problem`](#type-Problem) — Why a request failed.

## Referenced types

### <a id="type-Cake"></a>Cake

`object` — A cake that the shop sells.
- **id** `string` uuid required read-only
- **name** `string` required (min length: 1, max length: 80)
- **sku** `string` (pattern: `^CK-[0-9]{4}$`) — The stock number of the cake.
- **flavor** [`Flavor`](#type-Flavor) required (`chocolate`, `vanilla`, `lemon`, `carrot`, `red-velvet`) — The flavor of a cake.
- **price** [`Money`](#type-Money) required — An amount of money.
- **layers** `integer` required (minimum: 1, maximum: 12, default: `2`)
- **vegan** `boolean` (default: `false`)
- **rating** `number` float (minimum: 0, maximum: 5)
- **tags** `string[]` (max items: 10, unique items)
- **decoration** [`Decoration`](#type-Decoration) — What is on top of a cake.
- **nutrition** [`CakePropertiesNutrition`](#type-Cake_properties_nutrition) — Grams in one slice, by nutrient.
- **recipeNotes** `string` write-only — Notes for the bakers. The shop does not send them back.
- **shape** `string` deprecated — Use `tags`.
- **retiredAt** `string` date-time nullable
- **createdAt** `string` date-time required read-only

### <a id="type-Cake_properties_nutrition"></a>CakePropertiesNutrition

`object` — Grams in one slice, by nutrient.
- **«additional properties»** `number`

### <a id="type-CakePage"></a>CakePage

`object` — One page of cakes.
- **items** [`Cake[]`](#type-Cake) required
- **nextCursor** `string` nullable

### <a id="type-Decoration"></a>Decoration

`union` — What is on top of a cake.
- [`Topper`](#type-Topper) — A figure on top of a cake.
- [`Inscription`](#type-Inscription) — Words on top of a cake.

### <a id="type-Flavor"></a>Flavor

`string` (`chocolate`, `vanilla`, `lemon`, `carrot`, `red-velvet`) — The flavor of a cake.

### <a id="type-Inscription"></a>Inscription

`object` — Words on top of a cake.
- **kind** `string` required (`inscription`)
- **text** `string` required (max length: 40)

### <a id="type-Money"></a>Money

`object` — An amount of money.
- **amount** `integer` int64 required (minimum: 0) — The amount in the smallest unit of the currency.
- **currency** [`MoneyPropertiesCurrency`](#type-Money_properties_currency) required (`EUR`, `USD`, `GBP`)

### <a id="type-Money_properties_currency"></a>MoneyPropertiesCurrency

`string` (`EUR`, `USD`, `GBP`)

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

### <a id="type-Topper"></a>Topper

`object` — A figure on top of a cake.
- **kind** `string` required (`topper`)
- **figure** `string` required