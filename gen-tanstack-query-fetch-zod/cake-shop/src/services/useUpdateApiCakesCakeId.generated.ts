import {type Cake, cake} from '@/types/cake.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseUpdateApiCakesCakeIdArgs = {cakeId: string, body: Cake};

export const useUpdateApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UseUpdateApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UseUpdateApiCakesCakeIdArgs) => {
      return fetch(`/cakes/${cakeId}`, {
        method: 'PUT',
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
