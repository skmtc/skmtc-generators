import type {PatchApiCakesCakeIdBody} from '@/types/patchApiCakesCakeIdBody.generated.ts'
import {cake, type Cake} from '@/types/cake.generated.ts'
import {supabase} from '@/lib/supabase'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UsePatchApiCakesCakeIdArgs = {cakeId: string, body: PatchApiCakesCakeIdBody};

export const usePatchApiCakesCakeId = (args: UseMutationOptions<Cake,Error,UsePatchApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId, body}: UsePatchApiCakesCakeIdArgs) => {      
      const { data, error } = await supabase.functions.invoke(`/cakes/${cakeId}`, {
        method: 'PATCH',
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
