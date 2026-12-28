import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { placeStyles } from '@/features/places/placeStyles';

import { countBlocked, unblockAll } from './sharingService';

/** 이름 없이 보여주므로 누구를 차단했는지 고를 수 없다. 대신 한꺼번에 푼다. */
export function BlockedSharers() {
  const queryClient = useQueryClient();
  const { data: count = 0 } = useQuery({ queryKey: ['sharing', 'blocked'], queryFn: countBlocked });
  const unblock = useMutation({ mutationFn: unblockAll, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sharing'] }) });
  if (count === 0) return null;
  return (
    <View style={styles.row}>
      <Text style={placeStyles.hint}>{`${count}명의 책을 보지 않고 있어요.`}</Text>
      <Button variant="plain" label="모두 다시 보기" isBusy={unblock.isPending} onPress={() => unblock.mutate()} />
      <ErrorMessage message={unblock.error?.message ?? null} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' } });
