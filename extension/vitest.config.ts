import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: [
        'src/app/**/*.ts',
        'src/infra/**/*.ts',
        'src/lib/rank/**/*.ts',
        'src/lib/analyze/**/*.ts',
        'src/lib/relevance/**/*.ts',
        'src/lib/history.ts',
        'src/lib/platform/**/*.ts',
        'src/lib/transcript/normalize.ts',
      ],
      exclude: [
        'src/**/*.test.ts',
        'src/**/__tests__/**',
        'src/**/*.d.ts',
        'src/infra/search/index.ts',
        'src/infra/search/enrich.ts',
        'src/lib/analyze/llm.ts',
        'src/infra/analytics/**',
      ],
      thresholds: {
        lines: 80,
        functions: 70,
        statements: 80,
        branches: 65,
      },
    },
  },
});
