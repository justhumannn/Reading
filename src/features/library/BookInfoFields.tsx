import { StyleSheet, View } from 'react-native';

import { TextField } from '@/components/TextField';

import { BOOK_INFO_LIMITS } from './bookInfo';

/** 입력칸에 적힌 그대로의 값. */
export type BookInfoDraft = { title: string; author: string; publisher: string };

const FIELDS: readonly (readonly [keyof BookInfoDraft, string])[] = [['title', '제목'], ['author', '저자'], ['publisher', '출판사']];

type Props = { value: BookInfoDraft; onChange: (value: BookInfoDraft) => void };

export function BookInfoFields({ value, onChange }: Props) {
  return (
    <View style={styles.fields}>
      {FIELDS.map(([field, label]) => (
        <TextField
          key={field}
          label={label}
          value={value[field]}
          onChangeText={(text) => onChange({ ...value, [field]: text })}
          maxLength={BOOK_INFO_LIMITS[field]}
          autoCorrect={false}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: 14 } });
