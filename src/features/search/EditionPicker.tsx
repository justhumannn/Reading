import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import type { ReadingStatus } from '@/features/library/libraryService';
import { colors, fonts, radius } from '@/theme';

import { AddFooter } from './AddFooter';
import { addCustomEditionToLibrary, addToLibrary, type EditionTarget } from './bookService';
import { BookSummary, describeBook, ProductLink } from './BookSummary';
import { type Book, type BookList, MAX_QUERY_LENGTH } from './contract';
import { IncompleteNotice } from './IncompleteNotice';
import { SourceCredit } from './SourceCredit';
import { useAddToLibrary } from './useAddToLibrary';

const COVER_WIDTH = 112;
const CUSTOM = 'custom';
const CUSTOM_LABEL = '내 책의 표지가 여기 없어요';

const bookKey = ({ source, sourceItemId }: Pick<Book, 'source' | 'sourceItemId'>) => `${source}:${sourceItemId}`;

/** '밤의 서재 (10주년 리커버)'로 찾으면 다른 판본이 빠지므로 끝의 괄호를 뗀다. */
function toSearchTitle(title: string): string {
  const base = title.replace(/(\s*[([][^()[\]]*[)\]])+\s*$/, '').trim();
  return (base || title).slice(0, MAX_QUERY_LENGTH);
}

type Props = { list: BookList; target: EditionTarget; onRetry: () => void; onAdded: (entryId: string) => void; onSearchTitle: (title: string) => void };

export function EditionPicker({ list: { items: books, isComplete }, target, onRetry, onAdded, onSearchTitle }: Props) {
  const [tappedKey, setTappedKey] = useState<string | null>(null);
  const [customLabel, setCustomLabel] = useState('');
  const [status, setStatus] = useState<ReadingStatus>('finished');
  const { add, isAdding, error } = useAddToLibrary(onAdded);

  // 표지가 다른 판본이 여럿이거나 빠졌을 수 있으면 앱이 대신 고르지 않는다.
  const only = isComplete && books.length === 1 ? books[0] : undefined;
  const preselected = target.chosen ?? only;
  const selectedKey = tappedKey ?? (preselected ? bookKey(preselected) : null);
  const selectedBook = books.find((book) => bookKey(book) === selectedKey);
  const isbn13 = target.isbn13 ?? books[0]?.isbn13 ?? null;
  const isCustom = selectedKey === CUSTOM && isbn13 !== null;

  const handleAdd = () => {
    if (isCustom) add(() => addCustomEditionToLibrary({ isbn13, edition_label: customLabel }, status, books[0]?.bookClass));
    else if (selectedBook) add(() => addToLibrary(selectedBook, status));
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>{only ? '이 책이 맞나요?' : '내 책과 같은 표지를 골라 주세요'}</Text>
        {!isComplete && <IncompleteNotice onRetry={onRetry} />}
        <View accessibilityRole="radiogroup" accessibilityLabel="판본" style={styles.editions}>
          {books.map((book) => (
            <View key={bookKey(book)}>
              <EditionOption label={describeBook(book)} isSelected={bookKey(book) === selectedKey} onPress={() => setTappedKey(bookKey(book))}>
                <BookSummary book={book} coverWidth={COVER_WIDTH} />
              </EditionOption>
              <ProductLink book={book} />
            </View>
          ))}
          {isbn13 && (
            <EditionOption label={CUSTOM_LABEL} isSelected={isCustom} onPress={() => setTappedKey(CUSTOM)}>
              <Text style={styles.customTitle}>{CUSTOM_LABEL}</Text>
              <Text style={styles.hint}>다른 서점의 리커버나 한정판이라면 이름을 붙여 담을 수 있어요.</Text>
            </EditionOption>
          )}
          {isCustom && <TextField label="판본 이름" value={customLabel} onChangeText={setCustomLabel} maxLength={100} placeholder="예: 교보문고 리커버" />}
        </View>
        <Button variant="plain" label="같은 제목으로 더 찾기" disabled={isAdding} onPress={() => onSearchTitle(toSearchTitle(books[0]?.title ?? ''))} />
        <SourceCredit books={books} />
      </ScrollView>
      <AddFooter status={status} onChangeStatus={setStatus} error={error} disabled={!isCustom && !selectedBook} isAdding={isAdding} onAdd={handleAdd} />
    </>
  );
}

type OptionProps = { label: string; isSelected: boolean; onPress: () => void; children: ReactNode };

function EditionOption({ label, isSelected, onPress, children }: OptionProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: isSelected }}
      aria-checked={isSelected}
      onPress={onPress}
      style={[styles.option, isSelected && styles.optionSelected]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
  editions: { gap: 12 },
  option: { gap: 4, padding: 12, borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius },
  optionSelected: { borderColor: colors.ink, backgroundColor: colors.label },
  customTitle: { color: colors.ink, fontSize: 17, fontWeight: '700', lineHeight: 24 },
});
