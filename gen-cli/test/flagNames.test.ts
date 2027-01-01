/**
 * One rule splits a wire name and a rename into words (spec R2).
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { run } from './run.ts'
import { assertNoResultErrors, toDocumentObject } from './support.ts'

const document = toDocumentObject({
  openapi: '3.0.3',
  info: { title: 'Images', version: '1' },
  paths: {
    '/images': {
      post: {
        summary: 'Upload an image',
        parameters: [{ name: 'zoneID', in: 'query', schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  requireSignedURLs: { type: 'boolean' },
                  ipv4Cidr: { type: 'string' },
                  enableOAuth: { type: 'boolean' },
                  require2FA: { type: 'boolean' },
                  findByIDOrName: { type: 'string' },
                  TLSv1: { type: 'boolean' },
                  httpConfig: { type: 'object', properties: { maxURLLength: { type: 'integer' } } },
                  signed: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'OK' } },
      },
    },
  },
}, 'flag names document')

const { artifacts, manifest } = run({
  document,
  enrichments: { '/images': { post: { main: { properties: { signed: { name: 'signedURLs' } } } } } },
})
const upload = artifacts['src/cli/images/create.generated.ts']

Deno.test('a flag from a wire name splits at a capital after a digit, and in a run of capitals before a word', () => {
  assertNoResultErrors(manifest)

  assertStringIncludes(upload, `'--ipv4-cidr <value>'`)
  assertStringIncludes(upload, `'--http-config-max-url-length <value>'`)
  assertStringIncludes(upload, `'--zone-id <value>'`)
})

Deno.test('a plural of capitals stays one word', () => {
  assertStringIncludes(upload, `'--require-signed-urls'`)
  assertEquals(upload.includes('--require-signed-ur-ls'), false)
})

Deno.test('one capital is not a run, and a capital after a digit with no lower-case letter stays', () => {
  assertStringIncludes(upload, `'--enable-oauth'`)
  assertStringIncludes(upload, `'--require2fa'`)
})

Deno.test('a word of two letters after a run of capitals is a word, and a version is not', () => {
  assertStringIncludes(upload, `'--find-by-id-or-name <value>'`)
  assertStringIncludes(upload, `'--tlsv1'`)
})

Deno.test('a flag from a rename splits by the same rule', () => {
  assertStringIncludes(upload, `'--signed-urls <value>'`)
})
