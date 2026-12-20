import {type Cake, cake} from '@/types/cake.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseCreateApiCakesArgs = {body: Cake};

export const useCreateApiCakes = (args: UseMutationOptions<Cake,Error,UseCreateApiCakesArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({body}: UseCreateApiCakesArgs) => {
      return fetch(`/cakes`, {
        method: 'POST',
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
