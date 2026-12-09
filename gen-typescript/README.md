# @skmtc/gen-typescript

![Coverage](https://coveralls.io/repos/github/skmtc/skmtc-generators/badge.svg?branch=main&flag=gen-typescript)

OpenAPI to TypeScript type definitions generator for [Skmtc](https://skm.tc).

## Supported Features

- **Primitive types**: string, number, integer, boolean, null, unknown
- **Complex types**: object, array, union (oneOf/anyOf), references ($ref)
- **Modifiers**: nullable, optional properties, required properties
- **Enums**: Single values (literals) and multiple values (unions)
- **Objects**: Nested objects, empty objects, properties with special characters
- **Additional properties**: Record types, mixed with regular properties
- **Arrays**: Typed arrays, nested arrays, arrays of objects
- **References**: Schema references including recursive types
- **Name transformations**: kebab-case and snake_case to PascalCase

## Getting started

### Install Skmtc

```bash
deno install -g -A --unstable-worker-options jsr:@skmtc/cli -n skmtc -f
```

**Skmtc** runs on [Deno](https://deno.com). You can install it using 
- `curl -fsSL https://deno.land/install.sh | sh` on MacOS/Linux
- `irm https://deno.land/install.ps1 | iex` on Windows

### Create project and generate artifacts using TUI

```bash
skmtc
```

![](assets/demo.gif)

### Create project and generate artifacts using CLI

```bash
# Create project
skmtc init <project name>

# Install TypeScript generator
skmtc install @skmtc/gen-typescript <project name>

# Bundle generator code
skmtc bundle <project name>

# Generate artifacts from OpenAPI schema
skmtc generate <project name> <path or url to openapi schema>
```

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-typescript
```

Edit the source in `.skmtc/<project>/gen-typescript/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## Usage Examples

<details>
<summary><h3>Basic Primitive Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "components": {
    "schemas": {
      "User": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "age": { "type": "number" },
          "score": { "type": "integer" },
          "isActive": { "type": "boolean" }
        },
        "required": ["id", "age", "score", "isActive"]
      }
    }
  }
}
```

</td>
<td>

```typescript
export type User = {
  id: string,
  age: number,
  score: number,
  isActive: boolean
}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Optional Properties</h3></summary>

Properties not in the `required` array become optional:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Profile": {
    "type": "object",
    "properties": {
      "username": { "type": "string" },
      "bio": { "type": "string" },
      "website": { "type": "string" }
    },
    "required": ["username"]
  }
}
```

</td>
<td>

```typescript
export type Profile = {
  username: string,
  bio?: string | undefined,
  website?: string | undefined
}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>String Enums and Literal Unions</h3></summary>

Single enum values become literals, multiple values become unions:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Status": {
    "type": "string",
    "enum": ["active", "inactive", "pending"]
  },
  "Role": {
    "type": "string",
    "enum": ["admin"]
  }
}
```

</td>
<td>

```typescript
export type Status = 'active' | 'inactive' | 'pending'
export type Role = 'admin'
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Arrays</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Tags": {
    "type": "array",
    "items": { "type": "string" }
  },
  "Matrix": {
    "type": "array",
    "items": {
      "type": "array",
      "items": { "type": "number" }
    }
  }
}
```

</td>
<td>

```typescript
export type Tags = Array<string>
export type Matrix = Array<Array<number>>
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Nested Objects</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Company": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "address": {
        "type": "object",
        "properties": {
          "street": { "type": "string" },
          "city": { "type": "string" }
        },
        "required": ["street", "city"]
      }
    },
    "required": ["name", "address"]
  }
}
```

</td>
<td>

```typescript
// company.generated.ts
import type {CompanyPropertiesAddress} from '@/types/companyPropertiesAddress.generated.ts'

export type Company = {
  name: string,
  address: CompanyPropertiesAddress
}

// companyPropertiesAddress.generated.ts
export type CompanyPropertiesAddress = {
  street: string,
  city: string
}
```

</td>
</tr>
</table>

The parser makes each nested object a component of the document. Its name
comes from its place: the property `address` of `Company` is
`Company_properties_address`. The generator writes it as a model with its
own name and file, and the parent imports it. The same occurs for a union,
an intersection, a map (an object with only `additionalProperties`) and an
enum of two values or more, in a property, an array, a union, a request
body, a response or a parameter.

</details>

<details>
<summary><h3>Nullable Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Article": {
    "type": "object",
    "properties": {
      "title": { "type": "string" },
      "publishedAt": {
        "type": "string",
        "nullable": true
      }
    },
    "required": ["title", "publishedAt"]
  }
}
```

</td>
<td>

```typescript
export type Article = {
  title: string,
  publishedAt: string | null
}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Union Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "StringOrNumber": {
    "anyOf": [
      { "type": "string" },
      { "type": "number" }
    ]
  },
  "Pet": {
    "oneOf": [
      {
        "type": "object",
        "properties": {
          "type": { "type": "string", "enum": ["cat"] },
          "meow": { "type": "boolean" }
        },
        "required": ["type", "meow"]
      },
      {
        "type": "object",
        "properties": {
          "type": { "type": "string", "enum": ["dog"] },
          "bark": { "type": "boolean" }
        },
        "required": ["type", "bark"]
      }
    ]
  }
}
```

</td>
<td>

```typescript
export type StringOrNumber = string | number

// Each object member of the union is a model of its own.
export type Pet = PetOneOf0 | PetOneOf1

export type PetOneOf0 = {
  type: 'cat',
  meow: boolean
}

export type PetOneOf1 = {
  type: 'dog',
  bark: boolean
}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Record Types (Additional Properties)</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Metadata": {
    "type": "object",
    "additionalProperties": { "type": "string" }
  },
  "Config": {
    "type": "object",
    "properties": {
      "id": { "type": "string" }
    },
    "required": ["id"],
    "additionalProperties": { "type": "number" }
  }
}
```

</td>
<td>

```typescript
export type Metadata = {[key: string]: string}

export type Config = {id: string, [key: string]: number | string}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>References and Recursive Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "Category": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "parent": { "$ref": "#/components/schemas/Category" }
    },
    "required": ["name"]
  }
}
```

</td>
<td>

```typescript
export type Category = {
  name: string,
  parent?: Category | undefined
}
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Type Name Transformations</h3></summary>

Schema names are automatically converted to PascalCase:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "user-profile": { "type": "string" },
  "api_response": { "type": "number" },
  "MyType": { "type": "boolean" }
}
```

</td>
<td>

```typescript
export type UserProfile = string
export type ApiResponse = number
export type MyType = boolean
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Empty Objects</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>TypeScript</th>
</tr>
<tr>
<td>

```json
{
  "EmptyObject": {
    "type": "object"
  }
}
```

</td>
<td>

```typescript
export type EmptyObject = Record<string, unknown>
```

</td>
</tr>
</table>

</details>

## Testing

Run tests for this generator:

```bash
cd gen-typescript && deno task test
```

Or with coverage:

```bash
deno task test:coverage
```

Generate HTML coverage report:

```bash
deno task coverage:html
```

## Support

- [Discord Community](https://discord.gg/skmtc)
- [GitHub Issues](https://github.com/skimah/skmtc-generators/issues)
- [Documentation](https://docs.skm.tc)

## License

[MIT](LICENSE).

## Naming a model

A model is named from its `refName` (the last segment of its `$ref`). Two
models can have names that come out the same, such as `pet` and `Pet`, or
refs to `…/A/properties/disk` and `…/B/properties/disk`. The second one
then gets a counter in its name, such as `Pet2`, and the manifest has a
`DUPLICATE_NAME` warning for it. For components, the order of
`components.schemas` decides which one is the second. A model that the
parser makes from a nested schema can get a counter too: the `disk` objects
of `pet` and `Pet` are `PetPropertiesDisk` and `PetPropertiesDisk2`. To
choose the name,
set `name` on one of them in `skmtc.config.json`:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-typescript": {
        // A component is keyed by its name, any other target by its whole pointer.
        "Pet": { "main": { "name": "upperPet" } },
        "#/components/schemas/B/properties/disk": { "main": { "name": "webServiceDisk" } }
      }
    }
  }
}
```

A `name` must be a valid name for a TypeScript type. A reserved word such as
`class`, or a built-in type name such as `string`, fails the run.

Write a pointer with no percent escapes: `#/paths/~1x~1{id}/…`, also when the
`$ref` in the document has `%7Bid%7D`.

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.
