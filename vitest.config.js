import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      include: ['src/services/labequipService.js', 'src/store.js'],
      exclude: ['src/**/*.jsx', 'src/lib/**'],
      all: false
    }
  }
})
