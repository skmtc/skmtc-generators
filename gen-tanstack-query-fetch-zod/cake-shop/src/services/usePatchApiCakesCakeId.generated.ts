import type {PatchApiCakesCakeIdBody} from '@/types/patchApiCakesCakeIdBody.generated.ts'
import {cake, type Cake} from '@/types/cake.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UsePatchApiCakesCakeIdArgs = {cakeId: string, body: PatchApiCakesCakeIdBody};

export const usePatchApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UsePatchApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UsePatchApiCakesCakeIdArgs) => {
      return fetch(`/cakes/${cakeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return cake.parse(await res.json())
      })
    },
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: ['cakes'] })

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    };
