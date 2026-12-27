import type { SupabaseClient } from '@supabase/supabase-js';

import type { BookServiceDeps } from './bookService.ts';

/** 캐시, 호출 한도, 공용 판본을 다루는 저장소. 관리자 권한 클라이언트가 필요하다. */
export function createStore(admin: SupabaseClient): Pick<BookServiceDeps, 'cache' | 'takeQuota' | 'editions'> {
  const findEdition: BookServiceDeps['editions']['find'] = async ({ source, sourceItemId }) => {
    const { data, error } = await admin.from('book_editions').select('id')
      .eq('source', source).eq('source_item_id', sourceItemId).maybeSingle();
    if (error) throw error;
    return data?.id ?? null;
  };

  return {
    cache: {
      async get(key) {
        const { data, error } = await admin.from('book_api_cache').select('payload')
          .eq('cache_key', key).gt('expires_at', new Date().toISOString()).maybeSingle();
        if (error) throw error;
        return data?.payload ?? null;
      },
      async set(key, value, ttlSeconds) {
        const { error } = await admin.rpc('store_book_api_cache', { p_cache_key: key, p_payload: value, p_ttl_seconds: ttlSeconds });
        if (error) throw error;
      },
    },
    async takeQuota(bucket, windowSeconds, limit, cost) {
      const { data, error } = await admin.rpc('take_book_api_quota', {
        p_bucket: bucket, p_window_seconds: windowSeconds, p_limit: limit, p_cost: cost,
      });
      if (error) throw error;
      return data === true;
    },
    editions: {
      find: findEdition,
      async save(edition) {
        const { error } = await admin.from('book_editions').upsert(
          { source: edition.source, source_item_id: edition.sourceItemId, isbn13: edition.isbn13, created_by: null },
          { onConflict: 'source,source_item_id', ignoreDuplicates: true },
        );
        if (error) throw error;
        const id = await findEdition(edition);
        if (!id) throw new Error('저장한 판본을 찾을 수 없습니다');
        return id;
      },
    },
  };
}
