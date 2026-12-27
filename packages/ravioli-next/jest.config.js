module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  // test/types is checked by `tsc --noEmit -p test/types`, not by jest.
  testMatch: ['**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/test/types/'],
  // Crafter and the projections are read from their sources, by their public entries only (test/boundary.test.ts).
  moduleNameMapper: {
    '^@warfog/crafter$': '<rootDir>/../crafter/src',
    '^@warfog/projections$': '<rootDir>/../projections/src',
    '^@warfog/projections/owner$': '<rootDir>/../projections/src/owner',
  },
  testTimeout: 120000,
}
