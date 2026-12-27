import { useMutation, useQueryClient } from '@tanstack/react-query';

/** 서재에 담고 목록을 새로 고친다. 담는 중에 화면을 떠났으면 onAdded는 부르지 않는다. */
export function useAddToLibrary(onAdded: (entryId: string) => void) {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (save: () => Promise<string>) => save(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['library'] }),
  });
  return { add: (save: () => Promise<string>) => mutate(save, { onSuccess: (entryId) => onAdded(entryId) }), isAdding: isPending, error };
}
