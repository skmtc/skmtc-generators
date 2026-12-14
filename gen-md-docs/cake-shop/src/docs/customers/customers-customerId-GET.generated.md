---
type: operation
title: "Get a customer."
operationId: "getCustomer"
method: GET
path: "/customers/{customerId}"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "customers"
---

# Get a customer.

Gets one customer.

`GET` `/customers/{customerId}`

## Security

- `Bearer` (HTTP bearer (JWT)) — A token of a member of staff.

## Path parameters

**customerId** `string` uuid required — The id of the customer.

## Responses

### `200` — The customer.

[`Customer`](#type-Customer) — How to reach a person.

### `404` — The shop has no such customer.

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