module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  // test/types is checked by `tsc --noEmit -p test/types`, not by jest.
  testMatch: ['**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/test/types/'],
  // Crafter is read from its sources, by its public entry only (test/boundary.test.ts).
  moduleNameMapper: { '^@warfog/crafter$': '<rootDir>/../crafter/src' },
  testTimeout: 120000,
}
