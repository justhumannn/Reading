import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { PlaceField } from '@/features/places/PlaceField';
import { confirm } from '@/lib/confirm';
import { useLeaveGuard } from '@/lib/useLeaveGuard';

import type { LibraryEntry, ReadingStatus } from './entry';
import { GenreField } from './GenreField';
import { removeEntry, updateRecord } from './libraryService';
import { RatingInput } from './RatingInput';
import { changePlace, changeStatus, formatDateInput, hasChanged, MAX_REVIEW_LENGTH, parseDraft, type RecordDraft, toDraft, toLocalDate } from './recordDraft';
import { SharingField } from './SharingField';
import { STATUS_LABELS } from './statusLabels';

type Props = { entry: LibraryEntry; bookPages: number | null; onDone: () => void };

export function RecordForm({ entry, bookPages, onDone }: Props) {
  const queryClient = useQueryClient();
  // 고친 칸만 따로 들고 있어, 서점 정보나 사진이 늦게 도착해도 쓰던 내용이 지워지지 않는다.
  const [edits, setEdits] = useState<Partial<RecordDraft>>({});
  const saved = toDraft(entry, bookPages);
  const draft = { ...saved, ...edits };
  const leave = useLeaveGuard(hasChanged(saved, edits));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['library'] });
    queryClient.invalidateQueries({ queryKey: ['sharing'] });
  };
  // 저장이 끝나기 전에 화면을 떠났으면 부르지 않도록, mutate에 직접 넘긴다.
  const goBack = { onSuccess: () => leave(onDone) };
  const save = useMutation({
    mutationFn: async () => {
      const result = parseDraft(draft, toLocalDate(new Date()), 'isShared' in edits);
      if (!result.ok) throw new Error(result.message);
      await updateRecord(entry.id, result.changes);
    },
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: () => removeEntry(entry), onSuccess: refresh });
  const isBusy = save.isPending || remove.isPending;

  const edit = (changes: Partial<RecordDraft>) => {
    // 이미 보낸 내용 뒤에 쓴 글은 저장되지 않으므로, 저장하는 동안에는 받지 않는다.
    if (isBusy) return;
    save.reset();
    setEdits({ ...edits, ...changes });
  };
  const handleRemove = async () => {
    const isConfirmed = await confirm({ title: '서재에서 뺄까요?', message: '이 책의 별점, 독후감, 사진도 함께 지워져요.', confirmLabel: '빼기' });
    if (!isConfirmed) return;
    save.reset();
    remove.mutate(undefined, goBack);
  };

  return (
    <View style={styles.form}>
      <ChoiceGroup
        label="읽기 상태"
        options={STATUS_LABELS}
        value={draft.status}
        onChange={(status: ReadingStatus) => edit(changeStatus(draft, status, toLocalDate(new Date())))}
      />
      <GenreField value={draft.genre} onChange={(genre) => edit({ genre })} />
      {draft.status !== 'want' && <RecordFields draft={draft} isHidden={entry.isHidden} onEdit={edit} />}
      <ErrorMessage message={(save.error ?? remove.error)?.message ?? null} />
      <Button label="저장" isBusy={save.isPending} disabled={remove.isPending} onPress={() => save.mutate(undefined, goBack)} />
      <Button variant="plain" label="서재에서 빼기" disabled={isBusy} onPress={handleRemove} />
    </View>
  );
}

function RecordFields({ draft, isHidden, onEdit }: { draft: RecordDraft; isHidden: boolean; onEdit: (changes: Partial<RecordDraft>) => void }) {
  const isFinished = draft.status === 'finished';
  return (
    <>
      {isFinished && <RatingInput value={draft.rating} onChange={(rating) => onEdit({ rating })} />}
      <View style={styles.pair}>
        {!isFinished && <NumberField label="읽은 쪽" value={draft.currentPage} onChange={(currentPage) => onEdit({ currentPage })} />}
        <NumberField label="전체 쪽" value={draft.totalPages} onChange={(totalPages) => onEdit({ totalPages })} />
      </View>
      <View style={styles.pair}>
        <DateField label="시작한 날" value={draft.startedOn} onChange={(startedOn) => onEdit({ startedOn })} />
        {isFinished && <DateField label="다 읽은 날" value={draft.finishedOn} onChange={(finishedOn) => onEdit({ finishedOn })} />}
      </View>
      <PlaceField value={draft.place} onChange={(place) => onEdit(changePlace(draft, place))} />
      {draft.place && <SharingField place={draft.place} value={draft.isShared} isHidden={isHidden} onChange={(isShared) => onEdit({ isShared })} />}
      <TextField label="독후감" value={draft.review} onChangeText={(review) => onEdit({ review })} multiline maxLength={MAX_REVIEW_LENGTH} />
    </>
  );
}

type FieldProps = { label: string; value: string; onChange: (value: string) => void };

function NumberField({ label, value, onChange }: FieldProps) {
  return <View style={styles.half}><TextField label={label} value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={6} /></View>;
}

function DateField({ label, value, onChange }: FieldProps) {
  return (
    <View style={styles.half}>
      <TextField label={label} value={value} onChangeText={(text) => onChange(formatDateInput(text))} keyboardType="number-pad" placeholder="연-월-일" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  half: { flexGrow: 1, flexBasis: 120 },
});
