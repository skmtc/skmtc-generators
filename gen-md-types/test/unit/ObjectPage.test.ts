import { assert, assertEquals } from '@std/assert'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { toRefParts } from '@skmtc/core/refFns'
import { ObjectPage } from '../../src/snippets/ObjectPage.ts'
import { MdFile } from '../../src/lang/MdFile.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toParsedDocument } from '../helpers/toParsedDocument.ts'

Deno.test('ObjectPage - writes frontmatter, the title heading and the object, on a page of its own', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.3',
    info: { title: 'Payments', version: '1' },
    paths: {},
    components: {
      schemas: {
        customer: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
      }
    }
  })
  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const page = toModelRef({ context, ref: toRefParts({ $ref: '#/components/schemas/customer' }), projection: ObjectPage })

  assertEquals(page.settings.exportPath, '@/docs/_types/customer.generated.md')

  const file = context.getFile(page.settings.exportPath)
  assert(file instanceof MdFile)

  assertEquals(
    `${file}`,
    [
      '---\ntype: schema\nname: "customer"\ntitle: "Customer"\n---',
      '# <a id="type-customer"></a>Customer',
      '`object`\n- **name** `string` required'
    ].join('\n\n')
  )
})
