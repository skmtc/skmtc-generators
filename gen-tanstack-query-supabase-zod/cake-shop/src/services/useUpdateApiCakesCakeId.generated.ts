import {type Cake, cake} from '@/types/cake.generated.ts'
import {supabase} from '@/lib/supabase'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseUpdateApiCakesCakeIdArgs = {cakeId: string, body: Cake};

export const useUpdateApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UseUpdateApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UseUpdateApiCakesCakeIdArgs) => {      
      const { data, error } = await supabase.functions.invoke(`/cakes/${cakeId}`, {
        method: 'PUT',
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
