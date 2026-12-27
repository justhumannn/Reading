import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { parseEnv } from './env';
import { createSecureSessionStorage } from './secureSessionStorage';

// EXPO_PUBLIC_ 변수는 빌드할 때 치환되므로 이름을 그대로 적어야 한다.
const env = parseEnv({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

// 웹은 개발 중 화면 확인용이며 보안 저장소가 없어 브라우저 기본 저장소를 쓴다.
const storage = Platform.OS === 'web' ? undefined : createSecureSessionStorage(SecureStore);

export const supabase = createClient(env.supabaseUrl, env.supabasePublishableKey, {
  auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
