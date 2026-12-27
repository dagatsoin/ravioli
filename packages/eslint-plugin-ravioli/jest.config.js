module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/test/fixtures/'],
  // names.test.ts reads names.ts of the projections from its sources, which read Crafter from its sources.
  moduleNameMapper: { '^@warfog/crafter$': '<rootDir>/../crafter/src' },
  testTimeout: 120000,
}
