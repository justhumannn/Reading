/** app: 화면과 로직, server: Supabase 서버 함수와 관리용 스크립트. 로컬 Supabase가 필요한 테스트는 jest.integration.config.js에 있다. */
const babelPreset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo')] });

module.exports = {
  // 첫 화면 테스트는 모듈을 불러오느라 느려서, 바쁜 컴퓨터에서는 기본 5초를 넘기기도 한다.
  testTimeout: 15000,
  projects: [
    { displayName: 'app', preset: 'jest-expo', testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'], setupFilesAfterEnv: ['<rootDir>/tests/setupApp.js'] },
    {
      displayName: 'server',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/supabase/functions/**/*.test.ts', '<rootDir>/scripts/**/*.test.ts'],
      transform: { '^.+\\.tsx?$': ['babel-jest', { presets: [babelPreset] }] },
    },
  ],
  // 서버 함수의 index.ts와 store.ts는 실제 DB가 필요해 통합 테스트에서 확인한다.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'supabase/functions/**/*.ts',
    'scripts/**/*.ts',
    '!src/app/**',
    '!src/lib/testQueryClient.tsx',
    '!**/*.test.{ts,tsx}',
    '!supabase/functions/**/{index,store}.ts',
    '!scripts/places/import.ts',
    '!scripts/release/{check,buildSite}.ts',
  ],
  coverageThreshold: { global: { statements: 80, branches: 80, functions: 80, lines: 80 } },
};
