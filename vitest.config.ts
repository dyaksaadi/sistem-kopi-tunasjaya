import { defineConfig } from 'vitest/config';
import path from 'path';

// Test unit logika murni (tanpa React plugin — file test adalah .ts murni)
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts']
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
});
