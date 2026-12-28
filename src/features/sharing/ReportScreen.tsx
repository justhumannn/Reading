import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { confirm } from '@/lib/confirm';
import { placeStyles } from '@/features/places/placeStyles';

import { blockSharer, REPORT_REASONS, reportBook, type ReportReason } from './sharingService';

type Props = { entryId: string; title: string; onClose: () => void };

/** 책 한 권을 신고하거나, 그 책을 놓은 사람을 차단한다. 둘 다 상대에게 알리지 않는다. */
export function ReportScreen({ entryId, title, onClose }: Props) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<ReportReason>('cover');
  // 신고했거나 이미 사라진 책이 목록에 남지 않도록, 창을 닫을 때 새로 불러온다.
  const close = () => {
    if (report.isPending || block.isPending) return;
    if (report.isSuccess || report.isError || block.isError) queryClient.invalidateQueries({ queryKey: ['sharing'] });
    onClose();
  };
  const report = useMutation({ mutationFn: () => reportBook(entryId, reason) });
  const block = useMutation({
    mutationFn: () => blockSharer(entryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sharing'] });
      onClose();
    },
  });
  const isBusy = report.isPending || block.isPending;
  // 앞서 실패한 일의 오류가 새로 한 일의 결과처럼 보이지 않게 지운다.
  const sendReport = () => {
    block.reset();
    report.mutate();
  };
  const sendBlock = async () => {
    const isConfirmed = await confirm({
      title: '이 사람이 놓은 책을 모두 숨길까요?', message: '한 사람만 골라 다시 볼 수는 없어요. 차단을 풀면 숨긴 책이 모두 다시 보여요.', confirmLabel: '숨기기',
    });
    if (!isConfirmed) return;
    if (report.isError) report.reset();
    block.mutate();
  };
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SafeAreaView style={placeStyles.screen}>
          <ScrollView contentContainerStyle={[placeStyles.content, styles.content]}>
            <Text accessibilityRole="header" style={placeStyles.title}>{report.isSuccess ? '신고했어요' : '무엇이 문제인가요?'}</Text>
            {report.isSuccess ? (
              <Text accessibilityLiveRegion="polite" style={placeStyles.hint}>이 책은 이제 나에게 보이지 않아요. 여러 사람이 신고하면 모두에게 가려져요.</Text>
            ) : (
              <>
                <Text style={placeStyles.hint}>{title}</Text>
                <ChoiceGroup label="신고하는 까닭" options={REPORT_REASONS} value={reason} onChange={setReason} />
                <Button label="신고하기" isBusy={report.isPending} disabled={block.isPending} onPress={sendReport} />
              </>
            )}
            <ErrorMessage message={(report.error ?? block.error)?.message ?? null} />
            <Button variant="plain" label="이 사람이 놓은 책 모두 보지 않기" isBusy={block.isPending} disabled={report.isPending} onPress={sendBlock} />
            <Text style={placeStyles.hint}>신고와 차단은 상대에게 알리지 않아요. 차단은 ‘장소 둘러보기’에서 풀 수 있어요.</Text>
            <Button variant="plain" label="닫기" disabled={isBusy} onPress={close} />
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({ content: { gap: 16 } });
