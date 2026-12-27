// 로컬 Supabase가 켜져 있어야 한다: npm run db:start
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
  transform: { '^.+\\.tsx?$': ['babel-jest', { presets: [require.resolve('babel-preset-expo', { paths: [require.resolve('expo')] })] }] },
  testTimeout: 20000,
};
