import { GenerateContext } from '@skmtc/core/GenerateContext'
import { OasDocument } from '@skmtc/core/OasDocument'
import type { SkmtcParsedDocument } from '@skmtc/core/SkmtcDocument'
import * as log from '@std/log/logger'
import { typescriptEntry } from '../../src/mod.ts'

type ToGenerateContextArgs = {
  oasDocument?: SkmtcParsedDocument
}

export const toGenerateContext = ({ oasDocument }: ToGenerateContextArgs = {}) => {
  const context = new GenerateContext({
    document: oasDocument ?? { type: 'oas', value: new OasDocument() },
    settings: undefined,
    logger: new log.Logger('test', 'ERROR'),
    captureCurrentResult: () => {},
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-cli-typescript': typescriptEntry
    })
  })

  return context
}
