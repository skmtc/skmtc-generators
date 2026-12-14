import type {PatchApiCakesCakeIdBody} from '@/types/patchApiCakesCakeIdBody.generated.ts'
import {cake, type Cake} from '@/types/cake.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UsePatchApiCakesCakeIdArgs = {cakeId: string, body: PatchApiCakesCakeIdBody};

export const usePatchApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UsePatchApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UsePatchApiCakesCakeIdArgs) => {
      const res = await fetch(`/cakes/${cakeId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })

      const data = await res.json()

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      return cake.parse(data)
    },
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: ['cakes']})

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    };
