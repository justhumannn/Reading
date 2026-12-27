import { z } from 'zod';

const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';

const envSchema = z.object({
  supabaseUrl: z.url('EXPO_PUBLIC_SUPABASE_URL에 Supabase 주소를 넣어 주세요.'),
  supabasePublishableKey: z
    .string('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY에 공개용 키를 넣어 주세요.')
    .min(1, 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY에 공개용 키를 넣어 주세요.')
    .refine((key) => key.startsWith(PUBLISHABLE_KEY_PREFIX), '비밀 키는 앱에 넣을 수 없습니다. sb_publishable_로 시작하는 공개용 키를 쓰세요.'),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(input: Partial<Record<keyof Env, string | undefined>>): Env {
  const result = envSchema.safeParse(input);
  if (result.success) return result.data;
  const reasons = result.error.issues.map((issue) => issue.message).join('\n');
  throw new Error(`환경 변수 설정이 필요합니다. .env.example을 참고하세요.\n${reasons}`);
}
