import { z } from 'zod';

import { ENTRY_COLUMNS, entryRowSchema } from '@/features/library/entry';
import { shiftMonth } from '@/lib/date';
import { supabase } from '@/lib/supabase';

const readingDaySchema = z.object({ read_on: z.string(), entry: entryRowSchema }).transform(({ read_on, entry }) => ({ readOn: read_on, entry }));

/** 책을 읽은 날과, 그날 가장 먼저 읽은 책. */
export type ReadingDay = z.output<typeof readingDaySchema>;

/** 한 달 동안 책을 읽은 날. 읽은 쪽을 저장할 때 서버가 저절로 남긴 것이라 앱에서 적거나 고치지 않는다. */
export async function fetchReadingDays(month: string): Promise<ReadingDay[]> {
  const { data, error } = await supabase
    .from('reading_days')
    .select(`read_on, entry:library_entries(${ENTRY_COLUMNS})`)
    .gte('read_on', `${month}-01`)
    .lt('read_on', `${shiftMonth(month, 1)}-01`)
    .order('read_on').order('recorded_at').order('entry_id');
  if (error) throw error;
  const days = z.array(readingDaySchema).parse(data);
  return days.filter(({ readOn }, index) => readOn !== days[index - 1]?.readOn);
}
