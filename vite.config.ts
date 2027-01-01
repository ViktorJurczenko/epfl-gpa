// vitest/config re-exports Vite's defineConfig, typed with the `test` block.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: 'v8',
      // The pure logic is what the tests target; components aren't tested yet.
      include: [
        'src/app/pages.ts',
        'src/domain/**',
        'src/lib/**',
        'src/features/scenarios/*.ts',
        'src/features/auth/epflEmail.ts',
        'src/catalog/*.ts',
        'src/persistence/*Storage.ts',
        'src/persistence/accountSaver.ts',
        'src/persistence/saveQueue.ts',
      ],
      // text: printed in the terminal; json-summary: read by CI for the run
      // summary; lcov: read by Sonar.
      reporter: ['text', 'json-summary', 'lcov'],
    },
  },
});
