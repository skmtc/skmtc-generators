/**
 * Shared end-to-end fixtures for the generators' tests: small documents, one
 * Parse → Generate → Render run over them, and checks on the run's results.
 *
 * Private and never published — the release script skips `private: true`
 * members — so it holds test code only.
 */
import { assert, assertEquals } from '@std/assert'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import type { ResultsItem, ResultType } from '@skmtc/core/Results'
import type { SkipPaths, SystemSettings } from '@skmtc/core/Settings'
import type { OpenAPIV3 } from 'openapi-types'
import cakeShopMain31 from '@skmtc/cake-shop/main/3.1' with { type: 'json' }
import { patterns } from '@skmtc/cake-shop/names/patterns'

type ToArtifactsArgs = Parameters<typeof toArtifacts>[0]

/** A generator entry, as `toArtifacts` expects it in the config map. */
export type GeneratorEntry = ReturnType<ToArtifactsArgs['toGeneratorConfigMap']>[string]

/** Two models with a cross-file ref, so the user file has to import the status file. */
export const modelDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          status: { $ref: '#/components/schemas/Status' }
        },
        required: ['id', 'status']
      },
      Status: { type: 'string', enum: ['active', 'inactive'] }
    }
  }
}

/** A list and a create operation over two models. */
export const operationDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/users': {
      get: {
        responses: {
          '200': {
            description: 'Every user',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/User' } }
              }
            }
          }
        }
      },
      post: {
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/NewUser' } } }
        },
        responses: {
          '201': {
            description: 'The created user',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } }
          }
        }
      }
    }
  },
  components: {
    schemas: {
      User: {
        type: 'object',
        properties: { id: { type: 'string' }, name: { type: 'string' } },
        required: ['id', 'name']
      },
      NewUser: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name']
      }
    }
  }
}

/**
 * Three GET operations with an array in the response, of which only one lists
 * objects: a list of `$ref`s to an object (`/users`), a list of strings
 * (`/tags`), and one object that holds an array of strings (`/users/{id}`).
 */
export const listDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/users': {
      get: {
        responses: {
          '200': {
            description: 'Every user',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/User' } }
              }
            }
          }
        }
      }
    },
    '/tags': {
      get: {
        responses: {
          '200': {
            description: 'Every tag',
            content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } }
          }
        }
      }
    },
    '/users/{id}': {
      get: {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': {
            description: 'One user',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { tags: { type: 'array', items: { type: 'string' } } }
                }
              }
            }
          }
        }
      }
    }
  },
  components: {
    schemas: {
      User: {
        type: 'object',
        properties: { id: { type: 'string' }, name: { type: 'string' } },
        required: ['id', 'name']
      }
    }
  }
}

const isDocumentObject = (value: unknown): value is OpenAPIV3.Document =>
  typeof value === 'object' && value !== null && 'openapi' in value && 'info' in value

/**
 * Narrow a 3.2 document to `OpenAPIV3.Document`. The `openapi-types` path
 * item has no `query` key and its example has no `dataValue`.
 */
export const toDocumentObject = (value: unknown, name: string): OpenAPIV3.Document => {
  assert(isDocumentObject(value), `${name} is not an OpenAPI document`)
  return value
}

/**
 * Cake Shop Main in OpenAPI 3.1 (`@skmtc/cake-shop`): the document that has
 * each part of OpenAPI that Skmtc supports, and nothing else. Core parses it
 * with no issue. Each generator has its output for this document in its
 * `cake-shop/` folder, and its README shows a part of it.
 */
export const cakeShopMainDocument: OpenAPIV3.Document = toDocumentObject(cakeShopMain31, 'Cake Shop Main 3.1')

/**
 * The document of one model pattern of Cake Shop Names (`@skmtc/cake-shop`):
 * a valid part of OpenAPI that is hard to write as code. The document has
 * only the schemas of that pattern, in OpenAPI 3.1, so a test of one pattern
 * does not get the names of another. `names/patterns.ts` of the package has
 * the list, and `NAMES.md` shows what each generator writes for each one.
 */
export const toModelPatternDocument = (id: string): OpenAPIV3.Document => {
  const pattern = patterns.find(pattern => pattern.id === id)

  assert(pattern !== undefined, `Cake Shop Names has no pattern '${id}'`)
  assert(pattern.kind === 'model', `The pattern '${id}' of Cake Shop Names is not a model pattern`)

  return toDocumentObject(
    {
      openapi: '3.1.0',
      info: { title: `Cake Shop Names: ${id}`, version: '1.0.0' },
      paths: {},
      components: { schemas: pattern.schemas },
    },
    `The pattern '${id}'`,
  )
}

/** A `head` and a `trace` operation, which some route frameworks have no method for. */
export const headTraceDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/ping': {
      head: { responses: { '204': { description: 'Alive' } } },
      trace: { responses: { '200': { description: 'The echoed request' } } }
    }
  }
}

const toStringParameter = (name: string, location: 'path' | 'query'): OpenAPIV3.ParameterObject => ({
  name,
  in: location,
  required: location === 'path',
  schema: { type: 'string' }
})

const toStringResponse = (): OpenAPIV3.ResponsesObject => ({
  '200': { description: 'A string', content: { 'application/json': { schema: { type: 'string' } } } }
})

/**
 * Parameter names that cannot be variables: `enterprise-team` and `actor.ip`
 * are not identifiers, and `export` is reserved. The second operation has only
 * names that can be variables.
 */
export const parameterNamesDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/teams/{enterprise-team}': {
      get: {
        parameters: [
          toStringParameter('enterprise-team', 'path'),
          toStringParameter('actor.ip', 'query'),
          toStringParameter('export', 'query')
        ],
        responses: toStringResponse()
      }
    },
    '/teams/{team_id}/members': {
      get: {
        parameters: [toStringParameter('team_id', 'path'), toStringParameter('pageSize', 'query')],
        responses: toStringResponse()
      }
    }
  }
}

/** A 3.2 document with one `query` operation and nothing else. */
export const queryDocument: OpenAPIV3.Document = toDocumentObject(
  {
    openapi: '3.2.0',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {
      '/users/search': {
        query: {
          tags: ['users'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', properties: { name: { type: 'string' } } }
              }
            }
          },
          responses: {
            '200': {
              description: 'The matching users',
              content: {
                'application/json': {
                  schema: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        }
      }
    }
  },
  'queryDocument'
)

/** A 3.2 document whose one response example carries a `dataValue`. */
export const dataValueDocument: OpenAPIV3.Document = toDocumentObject(
  {
    openapi: '3.2.0',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {
      '/users': {
        get: {
          responses: {
            '200': {
              description: 'Every user',
              content: {
                'application/json': {
                  schema: { type: 'array', items: { type: 'string' } },
                  examples: {
                    first: { dataValue: ['Ada Lovelace'] }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  'dataValueDocument'
)

/** A 3.2 document whose one response example carries only a `serializedValue`. */
export const serializedValueDocument: OpenAPIV3.Document = toDocumentObject(
  {
    openapi: '3.2.0',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {
      '/users': {
        get: {
          responses: {
            '200': {
              description: 'Every user',
              content: {
                'application/json': {
                  schema: { type: 'array', items: { type: 'string' } },
                  examples: {
                    first: { serializedValue: '["Grace Hopper"]' }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  'serializedValueDocument'
)

/** A 3.2 document whose one response example is an explicit `null`. */
export const nullExampleDocument: OpenAPIV3.Document = toDocumentObject(
  {
    openapi: '3.2.0',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {
      '/current-user': {
        get: {
          responses: {
            '200': {
              description: 'The signed-in user, or null',
              content: {
                'application/json': {
                  schema: { type: 'string' },
                  examples: {
                    signedOut: { dataValue: null }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  'nullExampleDocument'
)

/**
 * A `GET /users` whose success response offers one media type, such as
 * `application/vnd.api+json` or `*\/*`, to check which body a generator reads.
 */
export const toMediaTypeDocument = (
  mediaType: string,
  mediaTypeObject: OpenAPIV3.MediaTypeObject
): OpenAPIV3.Document => ({
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/users': {
      get: {
        responses: {
          '200': { description: 'Every user', content: { [mediaType]: mediaTypeObject } }
        }
      }
    }
  }
})

type RunE2eFixtureArgs = {
  /** The generator's package name, which keys it in the config map. */
  id: string
  entry: GeneratorEntry
  document: OpenAPIV3.Document
  /**
   * The generator's own enrichments: by path, method and variant for an
   * operation, or by model and variant for a model.
   */
  enrichments?: NonNullable<NonNullable<ToArtifactsArgs['settings']>['enrichments']>[string]
  /** How the document is parsed (`skmtc.config.json` `settings.parse`). */
  system?: SystemSettings
  /**
   * The generators that `entry` inserts from. Core needs the entry of each one
   * in the stack. The run names them in `settings.skip`, so it writes only
   * what `entry` inserts.
   */
  peers?: GeneratorEntry[]
  /** What `entry` leaves out, as `settings.skip` has it: by path, the methods and their variants. */
  skip?: SkipPaths
}

/** Run one generator over `document` with `basePath: './src'`. */
export const runE2eFixture = ({
  id,
  entry,
  document,
  enrichments,
  system,
  peers = [],
  skip = {}
}: RunE2eFixtureArgs): ReturnType<typeof toArtifacts> =>
  toArtifacts({
    traceId: `${id}-e2e`,
    spanId: 'fixture',
    startAt: Date.now(),
    document: { type: 'oas', value: document },
    settings: {
      basePath: './src',
      parse: system,
      skip: [...peers.map(peer => peer.id), { [id]: skip }],
      ...(enrichments ? { enrichments: { [id]: enrichments } } : {})
    },
    stackTrail: new StackTrail([]),
    silent: true,
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ [id]: entry, ...Object.fromEntries(peers.map(peer => [peer.id, peer])) })
  })

const toDataUrl = (source: string): string => `data:application/typescript,${encodeURIComponent(source)}`

/**
 * A URL that `import()` loads one generated file from, with the source in
 * `modules` in place of each module that the file imports. The import parses
 * the whole file, so it fails when the file is not valid TypeScript. It needs
 * no permissions, and it does not check types.
 */
export const toGeneratedUrl = (source: string, modules: Record<string, string>): string =>
  toDataUrl(
    Object.entries(modules).reduce(
      (acc, [name, module]) => acc.replace(`from '${name}'`, `from "${toDataUrl(module)}"`),
      source
    )
  )

/**
 * Every `ResultType` leaf in a manifest's results tree — the VALUES
 * only. The tree's keys are subject paths and methods, one level each
 * (`/error-logs` → `get`), and destination paths
 * (`ApiError.generated.kt`), so matching a substring
 * against the serialized tree reports an error for any document whose
 * own names contain one.
 */
export const toResultTypes = (results: ResultsItem): ResultType[] => {
  return Object.values(results).flatMap(value => {
    if (value === null) {
      return []
    }

    if (typeof value === 'string') {
      return [value]
    }

    if (Array.isArray(value)) {
      return value.flatMap(item => (item === null ? [] : toResultTypes(item)))
    }

    return toResultTypes(value)
  })
}

/**
 * A generate-phase throw lands in `manifest.results.generate` as a
 * per-subject `error`, and fails the run: `parseIssues` gets a
 * `RUN_FAILED` issue and no file renders.
 */
export const assertNoResultErrors = (manifest: { results: ResultsItem }): void => {
  assertEquals(toResultTypes(manifest.results).filter(result => result === 'error'), [])
}

/** The inverse gate: a run that MUST fail its subjects. */
export const assertHasResultError = (manifest: { results: ResultsItem }): void => {
  assertEquals(toResultTypes(manifest.results).includes('error'), true)
}

/**
 * Every recursive shape a model generator has to defer: two objects that
 * refer to each other (Employee, Team, with boolean, integer and number
 * enums on the model the cycle refers back to), an object that refers to itself
 * (TreeNode), a model that refers into the cycle from outside it
 * (Directory), a union of objects in a cycle (Shape, Group), a union that
 * refers to itself with no object on the way (JsonValue), an array model in
 * a cycle with an object (Crew, Person), and a record that holds itself
 * (Bag).
 */
export const cycleDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Cycle fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Employee: {
        type: 'object',
        required: ['name', 'role'],
        properties: {
          name: { type: 'string' },
          role: { type: 'string', enum: ['engineer', 'manager'] },
          nickname: { type: 'string', nullable: true },
          team: { $ref: '#/components/schemas/Team' },
          // Enums gen-typescript types as literals (`true`, `1 | 2 | 3`):
          // an annotation from that type checks the schema against them.
          active: { type: 'boolean', enum: [true] },
          level: { type: 'integer', enum: [1, 2, 3] },
          weight: { type: 'number', enum: [0.5, 1] }
        }
      },
      Team: {
        type: 'object',
        required: ['members'],
        properties: {
          members: { type: 'array', items: { $ref: '#/components/schemas/Employee' } },
          labels: { type: 'object', additionalProperties: { type: 'string' } }
        }
      },
      TreeNode: {
        type: 'object',
        required: ['value'],
        properties: {
          value: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/components/schemas/TreeNode' } }
        }
      },
      Directory: {
        type: 'object',
        required: ['lead'],
        properties: { lead: { $ref: '#/components/schemas/Employee' } }
      },
      Shape: {
        oneOf: [{ $ref: '#/components/schemas/Circle' }, { $ref: '#/components/schemas/Group' }]
      },
      Circle: {
        type: 'object',
        required: ['kind', 'radius'],
        properties: { kind: { type: 'string', enum: ['circle'] }, radius: { type: 'number' } }
      },
      Group: {
        type: 'object',
        required: ['kind', 'children'],
        properties: {
          kind: { type: 'string', enum: ['group'] },
          children: { type: 'array', items: { $ref: '#/components/schemas/Shape' } }
        }
      },
      JsonValue: {
        oneOf: [
          { type: 'string' },
          { type: 'number' },
          { type: 'boolean' },
          { type: 'array', items: { $ref: '#/components/schemas/JsonValue' } },
          { type: 'object', additionalProperties: { $ref: '#/components/schemas/JsonValue' } }
        ]
      },
      Person: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' }, crew: { $ref: '#/components/schemas/Crew' } }
      },
      Crew: { type: 'array', items: { $ref: '#/components/schemas/Person' } },
      Bag: { type: 'object', additionalProperties: { $ref: '#/components/schemas/Bag' } }
    }
  }
}

const toKind = (kind: string): OpenAPIV3.SchemaObject => ({ type: 'string', enum: [kind] })

/**
 * Discriminated unions whose members a validator's discriminated form may
 * not take: members that can (Pet), a nullable member (EnvVar, from
 * Cloudflare's `pages_env_vars`), a key with no literal value (Item, from
 * Cloudflare's `mcn_list_item`), a union inside a cycle (Shape, Group), a
 * member that is recursive on its own (Tree, Branch), two members that allow
 * one discriminator value (Coin), a member with a record beside its
 * properties (Box), and a member whose cycle runs through its record (Node).
 */
export const unionDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Union fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Pet: {
        oneOf: [{ $ref: '#/components/schemas/Cat' }, { $ref: '#/components/schemas/Dog' }],
        discriminator: { propertyName: 'type' }
      },
      Cat: { type: 'object', required: ['type'], properties: { type: toKind('cat'), meows: { type: 'boolean' } } },
      Dog: { type: 'object', required: ['type'], properties: { type: toKind('dog'), barks: { type: 'boolean' } } },
      EnvVar: {
        oneOf: [{ $ref: '#/components/schemas/PlainText' }, { $ref: '#/components/schemas/SecretText' }],
        discriminator: { propertyName: 'type' }
      },
      PlainText: {
        type: 'object',
        nullable: true,
        required: ['type', 'value'],
        properties: { type: toKind('plain_text'), value: { type: 'string' } }
      },
      SecretText: {
        type: 'object',
        required: ['type', 'value'],
        properties: { type: toKind('secret_text'), value: { type: 'string' } }
      },
      Item: {
        oneOf: [{ $ref: '#/components/schemas/Link' }, { $ref: '#/components/schemas/Note' }],
        discriminator: {
          propertyName: 'item_type',
          mapping: { link: '#/components/schemas/Link', note: '#/components/schemas/Note' }
        }
      },
      Link: {
        type: 'object',
        required: ['item_type', 'href'],
        properties: { item_type: { type: 'string' }, href: { type: 'string' } }
      },
      Note: {
        type: 'object',
        required: ['item_type', 'text'],
        properties: { item_type: { type: 'string' }, text: { type: 'string' } }
      },
      Shape: {
        oneOf: [{ $ref: '#/components/schemas/Circle' }, { $ref: '#/components/schemas/Group' }],
        discriminator: { propertyName: 'kind' }
      },
      Circle: {
        type: 'object',
        required: ['kind', 'radius'],
        properties: { kind: toKind('circle'), radius: { type: 'number' } }
      },
      Group: {
        type: 'object',
        required: ['kind', 'children'],
        properties: { kind: toKind('group'), children: { type: 'array', items: { $ref: '#/components/schemas/Shape' } } }
      },
      Tree: {
        oneOf: [{ $ref: '#/components/schemas/Leaf' }, { $ref: '#/components/schemas/Branch' }],
        discriminator: { propertyName: 'kind' }
      },
      Leaf: { type: 'object', required: ['kind'], properties: { kind: toKind('leaf'), value: { type: 'string' } } },
      Branch: {
        type: 'object',
        required: ['kind', 'branches'],
        properties: { kind: toKind('branch'), branches: { type: 'array', items: { $ref: '#/components/schemas/Branch' } } }
      },
      Coin: {
        oneOf: [{ $ref: '#/components/schemas/Heads' }, { $ref: '#/components/schemas/Tails' }],
        discriminator: { propertyName: 'side' }
      },
      Heads: { type: 'object', required: ['side', 'heads'], properties: { side: toKind('face'), heads: { type: 'boolean' } } },
      Tails: { type: 'object', required: ['side', 'tails'], properties: { side: toKind('face'), tails: { type: 'boolean' } } },
      Box: {
        oneOf: [{ $ref: '#/components/schemas/Crate' }, { $ref: '#/components/schemas/Envelope' }],
        discriminator: { propertyName: 'kind' }
      },
      Crate: {
        type: 'object',
        required: ['kind'],
        properties: { kind: toKind('crate') },
        additionalProperties: { type: 'string' }
      },
      Envelope: { type: 'object', required: ['kind'], properties: { kind: toKind('envelope') } },
      Node: {
        oneOf: [{ $ref: '#/components/schemas/Folder' }, { $ref: '#/components/schemas/File' }],
        discriminator: { propertyName: 'kind' }
      },
      Folder: {
        type: 'object',
        required: ['kind'],
        properties: { kind: toKind('folder') },
        additionalProperties: { $ref: '#/components/schemas/Node' }
      },
      File: { type: 'object', required: ['kind'], properties: { kind: toKind('file') } }
    }
  }
}

/**
 * Cycles whose plain rendering zod 4 or its types refuse: a recursive object
 * with `additionalProperties` (Node), an inline object with
 * `additionalProperties` inside a cycle (Holder's `meta`), and a model that
 * refers to itself through a discriminated `oneOf` property (Chain).
 */
export const cycleEdgeDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Cycle edge fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Node: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' }, children: { type: 'array', items: { $ref: '#/components/schemas/Node' } } },
        additionalProperties: { type: 'string' }
      },
      Holder: {
        type: 'object',
        properties: {
          meta: {
            type: 'object',
            properties: { back: { $ref: '#/components/schemas/Holder' } },
            additionalProperties: { type: 'string' }
          }
        }
      },
      Chain: {
        type: 'object',
        required: ['kind'],
        properties: {
          kind: toKind('chain'),
          next: {
            oneOf: [{ $ref: '#/components/schemas/Chain' }, { $ref: '#/components/schemas/Leaf' }],
            discriminator: { propertyName: 'kind' }
          }
        }
      },
      Leaf: { type: 'object', required: ['kind'], properties: { kind: toKind('leaf') } }
    }
  }
}

/**
 * Objects with `properties` and `additionalProperties` together (#101).
 * `additionalProperties` covers only the keys `properties` does not name:
 * any value beside named keys (Upload, from Sentry's snapshot upload body),
 * a typed record beside named keys of other types (Limits), a named key that
 * is not a plain word (Dotted), and a model that holds itself in its record
 * beside a named key (Tree), which a validator defers.
 */
export const additionalPropertiesDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Additional properties fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Upload: {
        type: 'object',
        required: ['app_id', 'images'],
        properties: { app_id: { type: 'string' }, images: { type: 'array', items: { type: 'string' } } },
        additionalProperties: true
      },
      Limits: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' }, note: { type: 'string' } },
        additionalProperties: { type: 'number' }
      },
      Dotted: {
        type: 'object',
        required: ['a.b'],
        properties: { 'a.b': { type: 'string' } },
        additionalProperties: { type: 'number' }
      },
      Tree: {
        type: 'object',
        required: ['label'],
        properties: { label: { type: 'string' } },
        additionalProperties: { $ref: '#/components/schemas/Tree' }
      }
    }
  }
}

/**
 * Schema names that are not valid bindings as a generator spells them. A
 * decapitalizing generator turns `Default` and `Delete` into reserved words,
 * and `2FA` starts with a digit in every generator. `Account` refers to all
 * three, so its file has to import each one by its repaired name.
 */
export const awkwardNamesDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Awkward names fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Default: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
      Delete: { type: 'string' },
      '2FA': { type: 'boolean' },
      Account: {
        type: 'object',
        required: ['settings', 'mode', 'secondFactor'],
        properties: {
          settings: { $ref: '#/components/schemas/Default' },
          mode: { $ref: '#/components/schemas/Delete' },
          secondFactor: { $ref: '#/components/schemas/2FA' }
        }
      }
    }
  }
}

/**
 * `pattern` values a generator writes as regex literals: a slash that would
 * end the literal (Url), a pattern written for another engine (Code, `(?i)`),
 * one that ends in a backslash (Escape), one that means letters only under
 * the `u` flag (Letters), one valid only without it (Dash), and on one object
 * an invalid pattern that holds `*\/` beside a valid one with a slash in a
 * class (Account).
 */
export const patternDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Pattern fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Url: { type: 'string', pattern: '^https://' },
      Code: { type: 'string', pattern: '(?i)abc' },
      Escape: { type: 'string', pattern: 'abc\\' },
      Letters: { type: 'string', pattern: '^\\p{L}+$' },
      Dash: { type: 'string', pattern: '^a\\-b$' },
      Account: {
        type: 'object',
        required: ['code', 'name'],
        properties: {
          code: { type: 'string', pattern: '(?i)x*/' },
          name: { type: 'string', pattern: '^[a-z/]+$' }
        }
      }
    }
  }
}

/**
 * A string model for each format gen-zod maps (`gen-zod/src/formats.ts`), one
 * with a format no validator checks (UriTemplate), one with a pattern (Slug),
 * and one with a format, a length and a pattern together (WorkEmail).
 */
export const stringFormatDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'String format fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      DateTime: { type: 'string', format: 'date-time' },
      Date: { type: 'string', format: 'date' },
      Duration: { type: 'string', format: 'duration' },
      Email: { type: 'string', format: 'email' },
      Uri: { type: 'string', format: 'uri' },
      Uuid: { type: 'string', format: 'uuid' },
      Ipv4: { type: 'string', format: 'ipv4' },
      Ipv6: { type: 'string', format: 'ipv6' },
      UriTemplate: { type: 'string', format: 'uri-template' },
      Slug: { type: 'string', pattern: '^[a-z]+(-[a-z]+)*$' },
      WorkEmail: { type: 'string', format: 'email', maxLength: 20, pattern: '@example\\.com$' }
    }
  }
}

type StringFormatCase = { model: string; value: string; accept: boolean }

/** A value each model of `stringFormatDocument` accepts, and one it refuses. */
export const stringFormatCases: StringFormatCase[] = [
  { model: 'DateTime', value: '2024-05-01T10:00:00Z', accept: true },
  // The trap: RFC 3339 allows an offset, and a date-time check refuses one unless asked.
  { model: 'DateTime', value: '2024-05-01T10:00:00+02:00', accept: true },
  { model: 'DateTime', value: '2024-05-01', accept: false },
  { model: 'Date', value: '2024-05-01', accept: true },
  { model: 'Date', value: '2024-13-01', accept: false },
  { model: 'Duration', value: 'P1DT2H', accept: true },
  { model: 'Duration', value: '1 day', accept: false },
  { model: 'Email', value: 'ada@example.com', accept: true },
  { model: 'Email', value: 'ada', accept: false },
  { model: 'Uri', value: 'https://example.com/a?b=c', accept: true },
  { model: 'Uri', value: 'not a uri', accept: false },
  { model: 'Uuid', value: '123e4567-e89b-42d3-a456-426614174000', accept: true },
  // The trap: a version digit of 0 is valid `format: uuid`, and an RFC 9562 check refuses it.
  { model: 'Uuid', value: '00000000-0000-0000-0000-000000000001', accept: true },
  { model: 'Uuid', value: '123e4567-e89b-02d3-0456-426614174000', accept: true },
  { model: 'Uuid', value: '123e4567', accept: false },
  { model: 'Ipv4', value: '192.168.0.1', accept: true },
  { model: 'Ipv4', value: '256.1.1.1', accept: false },
  { model: 'Ipv6', value: '2001:db8::1', accept: true },
  { model: 'Ipv6', value: '192.168.0.1', accept: false },
  { model: 'UriTemplate', value: 'https://example.com/{id}', accept: true },
  { model: 'UriTemplate', value: 'any text', accept: true },
  { model: 'Slug', value: 'a-slug', accept: true },
  { model: 'Slug', value: 'Not A Slug', accept: false },
  { model: 'WorkEmail', value: 'ada@example.com', accept: true },
  { model: 'WorkEmail', value: 'ada@other.com', accept: false },
  { model: 'WorkEmail', value: 'a.long.name@example.com', accept: false },
  { model: 'WorkEmail', value: '@example.com', accept: false }
]

/**
 * A `default` on an optional boolean, string and integer (Repo), on a
 * required key, an array and a nullable key (Job), and one inside a union
 * that refers to itself with no object on the way (Setting), which a model
 * generator defers as a whole. Node has one on a key that refers back into
 * its cycle, which a model generator defers as a getter. Tree has one on an
 * object that holds such a key without being deferred itself. Config has
 * `default: {}` on an object whose own key has a default.
 */
export const defaultDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Default fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Repo: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          archived: { type: 'boolean', default: false },
          visibility: { type: 'string', default: 'public' },
          per_page: { type: 'integer', default: 30 }
        }
      },
      Job: {
        type: 'object',
        required: ['state'],
        properties: {
          state: { type: 'string', default: 'queued' },
          tags: { type: 'array', items: { type: 'string' }, default: ['a'] },
          note: { type: 'string', nullable: true, default: null }
        }
      },
      Node: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/components/schemas/Node' }, default: [] }
        }
      },
      Tree: {
        type: 'object',
        properties: {
          meta: {
            type: 'object',
            default: {},
            properties: {
              flag: { type: 'boolean', default: true },
              parent: { $ref: '#/components/schemas/Tree' }
            }
          }
        }
      },
      Config: {
        type: 'object',
        properties: {
          opts: {
            type: 'object',
            default: {},
            properties: { enabled: { type: 'boolean', default: true } }
          }
        }
      },
      Setting: {
        oneOf: [
          { type: 'object', properties: { enabled: { type: 'boolean', default: true } } },
          { type: 'array', items: { $ref: '#/components/schemas/Setting' } }
        ]
      }
    }
  }
}

/**
 * An empty `enum: []` on each scalar type. The list allows no value, so a
 * generator that renders enums renders each one as never, not as `null` or
 * as the plain type.
 */
export const emptyEnumDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Empty enum fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      EmptyString: { type: 'string', enum: [] },
      EmptyNumber: { type: 'number', enum: [] },
      EmptyInteger: { type: 'integer', enum: [] },
      EmptyBoolean: { type: 'boolean', enum: [] }
    }
  }
}

/**
 * Enums of booleans, integers and numbers, in OpenAPI 3.0: an alias, an
 * inline property, an array, a union, a `null` in the list, an enum that the
 * parser removes, and integers just inside and just outside the safe range.
 *
 * `2 ** 53` is the first integer that is not safe. JavaScript holds it
 * exactly, so the document can name it.
 */
export const scalarEnumDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Scalar enum fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Deleted: { type: 'boolean', enum: [true] },
      Kept: { type: 'boolean', enum: [false] },
      AnyBoolean: { type: 'boolean', enum: [true, false] },
      Level: { type: 'integer', enum: [1, 2, 3] },
      Single: { type: 'integer', enum: [7] },
      Offset: { type: 'integer', enum: [-1, 0] },
      SafeEdge: { type: 'integer', enum: [9007199254740991, -9007199254740991] },
      Unsafe: { type: 'integer', enum: [1, 9007199254740992] },
      UnsafeNegative: { type: 'integer', enum: [-9007199254740992] },
      Ratio: { type: 'number', enum: [0.5, 1] },
      NullableDeleted: { type: 'boolean', nullable: true, enum: [true, null] },
      NullableLevel: { type: 'integer', nullable: true, enum: [1, 2, null] },
      NullableAnyBoolean: { type: 'boolean', nullable: true, enum: [true, false, null] },
      // A list with `null` only names no boolean and no integer.
      OnlyNull: { type: 'integer', nullable: true, enum: [null] },
      // One value has the wrong type, so the parser removes the list.
      Removed: { type: 'integer', enum: [1, 'two'] },
      // No `type`: the boolean `default` makes the parser read a boolean.
      Untyped: { enum: [true], default: true },
      Account: {
        type: 'object',
        required: ['deleted', 'level'],
        properties: {
          deleted: { type: 'boolean', enum: [false] },
          level: { $ref: '#/components/schemas/Level' },
          levels: { type: 'array', items: { type: 'integer', enum: [1, 2] } },
          flag: { oneOf: [{ type: 'boolean', enum: [false] }, { type: 'integer' }] },
          count: { oneOf: [{ type: 'integer', enum: [0, 1] }, { type: 'number' }] }
        }
      },
      Customer: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' }, deleted: { type: 'boolean', enum: [false] } }
      },
      Gone: {
        type: 'object',
        required: ['id', 'deleted'],
        properties: { id: { type: 'string' }, deleted: { type: 'boolean', enum: [true] } }
      },
      Party: { oneOf: [{ $ref: '#/components/schemas/Customer' }, { $ref: '#/components/schemas/Gone' }] }
    }
  }
}

/** Enums with a `null` in the list, as OpenAPI 3.1 writes them. */
export const scalarEnumDocument31 = {
  openapi: '3.1.0',
  info: { title: 'Scalar enum fixture, OpenAPI 3.1', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Deleted: { type: 'boolean', enum: [true] },
      Level: { type: 'integer', enum: [1, 2, 3] },
      NullableDeleted: { type: ['boolean', 'null'], enum: [true, null] },
      NullableLevel: { type: ['integer', 'null'], enum: [1, 2, null] },
      NullableAnyBoolean: { type: ['boolean', 'null'], enum: [true, false, null] },
      Unsafe: { type: 'integer', enum: [9007199254740992] },
      // The parser reads a `const` as an enum of one value.
      ConstInteger: { type: 'integer', const: 1 },
      ConstBoolean: { type: 'boolean', const: true }
    }
  }
}

/** A value, and whether a validator of `additionalPropertiesDocument` should accept it. */
export type AdditionalPropertiesCase = {
  name: string
  model: 'Upload' | 'Limits' | 'Dotted' | 'Tree'
  value: Record<string, unknown>
  accept: boolean
}

/**
 * What a validator generated from `additionalPropertiesDocument` should
 * accept. A test writes them into a consumer of the generated files, which
 * throws when a validator gets one wrong.
 */
export const additionalPropertiesCases: AdditionalPropertiesCase[] = [
  { name: 'an extra key of any type', model: 'Upload', value: { app_id: 'x', images: [], other: { a: 1 } }, accept: true },
  { name: 'the required keys missing', model: 'Upload', value: { other: 1 }, accept: false },
  { name: 'a string id beside number extras', model: 'Limits', value: { id: 'x', count: 1 }, accept: true },
  { name: 'an optional string beside number extras', model: 'Limits', value: { id: 'x', note: 'n', count: 1 }, accept: true },
  { name: 'an extra key that is not a number', model: 'Limits', value: { id: 'x', count: 'no' }, accept: false },
  { name: 'the required id missing', model: 'Limits', value: { count: 1 }, accept: false },
  { name: 'a dotted key beside number extras', model: 'Dotted', value: { 'a.b': 'x', aXb: 1 }, accept: true },
  // The trap: an unescaped `a.b` pattern matches `aXb`, which then skips the record check.
  { name: 'an extra key that looks like the dotted key', model: 'Dotted', value: { 'a.b': 'x', aXb: 'no' }, accept: false },
  { name: 'a nested tree as an extra key', model: 'Tree', value: { label: 'root', left: { label: 'leaf' } }, accept: true },
  { name: 'a nested tree without its label', model: 'Tree', value: { label: 'root', left: { other: {} } }, accept: false },
  { name: 'an extra key that is not a tree', model: 'Tree', value: { label: 'root', left: 'text' }, accept: false }
]

/** Keeps every `$ref` of an `allOf` as a member of an intersection, not only one that closes a cycle. */
export const keepAllRefs: SystemSettings = { intersections: 'all' }

/**
 * Intersections, when parsed with `keepAllRefs`: a ref and an object (Pet),
 * and a discriminated union whose members are intersections (Payment), which
 * a validator's discriminated form does not take.
 */
export const intersectionDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Intersection fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Animal: { type: 'object', required: ['kind'], properties: { kind: { type: 'string' } } },
      Pet: {
        allOf: [{ $ref: '#/components/schemas/Animal' }, { type: 'object', properties: { name: { type: 'string' } } }]
      },
      Payment: {
        oneOf: [{ $ref: '#/components/schemas/Card' }, { $ref: '#/components/schemas/Bank' }],
        discriminator: { propertyName: 'type' }
      },
      Amount: { type: 'object', required: ['amount'], properties: { amount: { type: 'number' } } },
      Card: {
        allOf: [
          { $ref: '#/components/schemas/Amount' },
          { type: 'object', required: ['type'], properties: { type: { type: 'string', enum: ['card'] } } }
        ]
      },
      Bank: {
        allOf: [
          { $ref: '#/components/schemas/Amount' },
          { type: 'object', required: ['type'], properties: { type: { type: 'string', enum: ['bank'] } } }
        ]
      }
    }
  }
}

/** A value that Payment of `intersectionDocument` allows: a member of the union, with the key of its base. */
export const paymentValue = { type: 'card', amount: 1 }

/**
 * Refs that close a cycle, which the parser keeps by default: in the items of
 * a model's own property (Node), and from a subtype to a base that leads back
 * to it (Closed). Closed has `additionalProperties: false` beside its
 * `allOf`, which the parser puts on the member with `b` only.
 */
export const intersectionCycleDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Intersection cycle fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Node: {
        type: 'object',
        required: ['name', 'children'],
        properties: {
          name: { type: 'string' },
          children: {
            type: 'array',
            items: {
              allOf: [
                { $ref: '#/components/schemas/Node' },
                { type: 'object', properties: { extra: { type: 'string' } } }
              ]
            }
          }
        }
      },
      Base: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string' }, closed: { $ref: '#/components/schemas/Closed' } }
      },
      Closed: {
        allOf: [{ $ref: '#/components/schemas/Base' }, { type: 'object', properties: { b: { type: 'string' } } }],
        additionalProperties: false
      }
    }
  }
}

/** A value that Node of `intersectionCycleDocument` allows, through its intersection. */
export const nodeValue = { name: 'r', children: [{ name: 'c', children: [], extra: 'e' }] }

/** A value that Closed of `intersectionCycleDocument` allows: a property of Base, and its own. */
export const closedValue = { kind: 'k', b: 'x' }

/**
 * `type: object` beside a `oneOf` whose members close a `$ref` cycle, as
 * skmtc-hub's EnrichmentField (skmtc-generators#151). Core keeps each member
 * that closes the cycle as an intersection of the parent's empty object and
 * the ref. The empty object of Field has no `additionalProperties` key, and
 * that of ClosedField has `additionalProperties: false`.
 */
export const objectOneOfCycleDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Object oneOf cycle fixture', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      Field: {
        type: 'object',
        oneOf: [
          { $ref: '#/components/schemas/StringField' },
          { $ref: '#/components/schemas/ArrayField' }
        ]
      },
      StringField: {
        type: 'object',
        required: ['type'],
        properties: { type: { type: 'string', enum: ['string'] } }
      },
      ArrayField: {
        type: 'object',
        required: ['type', 'items'],
        properties: {
          type: { type: 'string', enum: ['array'] },
          items: { $ref: '#/components/schemas/Field' }
        }
      },
      ClosedField: {
        type: 'object',
        additionalProperties: false,
        oneOf: [
          { $ref: '#/components/schemas/StringField' },
          { $ref: '#/components/schemas/ClosedArrayField' }
        ]
      },
      ClosedArrayField: {
        type: 'object',
        required: ['type', 'items'],
        properties: {
          type: { type: 'string', enum: ['array'] },
          items: { $ref: '#/components/schemas/ClosedField' }
        }
      }
    }
  }
}

export { checkGenerated } from './checkGenerated.ts'
export { shadcnCompilerOptions, shadcnImports, shadcnUi, supabaseClient } from './handwritten.ts'
export { checkGolden, toGoldenDifferences, toReadmeDifferences, writeGolden } from './golden.ts'
export { checkPython } from './checkPython.ts'
export { checkGo } from './checkGo.ts'
export { checkJava } from './checkJava.ts'
export { checkKotlin } from './checkKotlin.ts'
export { checkRust } from './checkRust.ts'
export { checkBlood } from './checkBlood.ts'
export { checkCsharp } from './checkCsharp.ts'
export { checkErlang } from './checkErlang.ts'
export { checkPhp } from './checkPhp.ts'
export { checkSwift, runSwift } from './checkSwift.ts'
export { checkScala, STTP_CLIENT } from './checkScala.ts'
export { checkRuby } from './checkRuby.ts'
