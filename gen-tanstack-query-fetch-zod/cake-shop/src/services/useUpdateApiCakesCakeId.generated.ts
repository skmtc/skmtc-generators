import {type Cake, cake} from '@/types/cake.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseUpdateApiCakesCakeIdArgs = {cakeId: string, body: Cake};

export const useUpdateApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UseUpdateApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UseUpdateApiCakesCakeIdArgs) => {
      const res = await fetch(`/cakes/${cakeId}`, {
        method: 'PUT',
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
