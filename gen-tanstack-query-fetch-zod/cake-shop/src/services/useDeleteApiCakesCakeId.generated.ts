import {z} from 'zod'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseDeleteApiCakesCakeIdArgs = {cakeId: string};

export const useDeleteApiCakesCakeIdResponse = z.void();

export type UseDeleteApiCakesCakeIdResponse = void;

export type DeleteApiCakesCakeIdBody = void;

export const useDeleteApiCakesCakeId = (args: UseMutationOptions<UseDeleteApiCakesCakeIdResponse,Error,UseDeleteApiCakesCakeIdArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({cakeId}: UseDeleteApiCakesCakeIdArgs) => {
      return fetch(`/cakes/${cakeId}`, {
        method: 'DELETE',
        
        
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return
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
