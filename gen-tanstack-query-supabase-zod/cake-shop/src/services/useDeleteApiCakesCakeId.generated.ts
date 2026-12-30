import {supabase} from '@/lib/supabase'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseDeleteApiCakesCakeIdArgs = {cakeId: string};

export const useDeleteApiCakesCakeId = (args: UseMutationOptions<void,Error,UseDeleteApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId}: UseDeleteApiCakesCakeIdArgs) => {      
      const { data, error } = await supabase.functions.invoke(`/cakes/${cakeId}`, {
        method: 'DELETE',
        
      })

      if (error) {
        throw error
      }

      return
    },
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: ['cakes']})

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    };
