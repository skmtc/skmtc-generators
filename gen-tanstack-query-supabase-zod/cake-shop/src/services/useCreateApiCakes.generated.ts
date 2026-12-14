import {type Cake, cake} from '@/types/cake.generated.ts'
import {supabase} from '@/lib/supabase'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseCreateApiCakesArgs = {body: Cake};

export const useCreateApiCakes = (args: UseMutationOptions<Cake,Error,UseCreateApiCakesArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({body}: UseCreateApiCakesArgs) => {      
      const { data, error } = await supabase.functions.invoke(`/cakes`, {
        method: 'POST',
        body,
      })

      if (error) {
        throw error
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
