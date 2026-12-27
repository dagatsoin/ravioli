module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/'],
  // Crafter is read from its sources, by its public entry only (test/boundary.test.ts).
  moduleNameMapper: { '^@warfog/crafter$': '<rootDir>/../crafter/src' },
  testTimeout: 120000,
}
