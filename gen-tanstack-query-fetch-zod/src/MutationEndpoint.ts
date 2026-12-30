import { toStringLiteral } from '@skmtc/lang-typescript'
import { List } from '@skmtc/core/List'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { MutationFn } from './MutationFn.ts'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

export class MutationEndpoint extends TanstackQueryBase {
  tags: List<string>
  mutationFn: MutationFn
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.tags = new List(operation.tags.map(tag => toStringLiteral(tag)), ', ')

    this.mutationFn = new MutationFn({ context, operation, settings })

    this.register({
      imports: {
        '@tanstack/react-query': ['useMutation', 'useQueryClient', 'UseMutationOptions']
      }
    })
  }

  override toString(): string {
    const { responseType, tsArgsName } = this.mutationFn

    return `(args: UseMutationOptions<${responseType},Error,${tsArgsName},unknown> = {}) => {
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
