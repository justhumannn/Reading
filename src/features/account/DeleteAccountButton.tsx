import { useMutation } from '@tanstack/react-query';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { confirm } from '@/lib/confirm';

import { deleteAccount } from './accountService';

/** 지우고 나면 SessionProvider가 로그인 화면으로 보낸다. */
export function DeleteAccountButton() {
  const remove = useMutation({ mutationFn: deleteAccount });
  const ask = async () => {
    const isConfirmed = await confirm({
      title: '계정을 지울까요?',
      message: '독서 기록과 독후감, 사진, 직접 만든 장소가 모두 사라지고 되돌릴 수 없어요. 공개한 책도 더는 보이지 않아요.',
      confirmLabel: '모두 지우기',
    });
    if (isConfirmed) remove.mutate();
  };
  return (
    <>
      <Button variant="plain" label="계정 지우기" isBusy={remove.isPending} onPress={ask} />
      <ErrorMessage message={remove.error?.message ?? null} />
    </>
  );
}
