import { toStringLiteral } from '@skmtc/lang-typescript'
import { List } from '@skmtc/core/List'
import { OasVoid } from '@skmtc/core/OasVoid'
import { toEndpointName } from '@skmtc/core/naming'
import { capitalize } from '@skmtc/core/strings'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { MutationFn } from './MutationFn.ts'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { TsProjection } from '@skmtc/gen-typescript'

export class MutationEndpoint extends TanstackQueryBase {
  tags: List<string>
  mutationFn: MutationFn
  requestBodyTsName: string
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.tags = new List(operation.tags?.map(tag => toStringLiteral(tag)) ?? [], ', ')

    this.mutationFn = new MutationFn({ context, operation, settings })

    const requestBody = this.insertNormalizedModel(TsProjection, {
      schema: operation.toRequestBody(({ schema }) => schema) ?? OasVoid.empty(),
      fallbackName: capitalize(`${toEndpointName(operation)}Body`)
    })

    this.requestBodyTsName = requestBody.identifier.name

    this.register({
      imports: {
        '@tanstack/react-query': ['useMutation', 'useQueryClient', 'UseMutationOptions']
      }
    })
  }

  override toString(): string {
    const { tsResponseName, tsArgsName } = this.mutationFn

    return `(args: UseMutationOptions<${tsResponseName},Error,${tsArgsName},unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: ${this.mutationFn},
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: [${this.tags}] })

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    }`
  }
}
