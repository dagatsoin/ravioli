// `LN1` (M4): what the package installs, so that the command runs in an app that set nothing up.
const pkg: any = require('../package.json')

describe('package.json', () => {
  it('LN1 M4-1 what the command requires is a dependency: the parser, eslint and typescript', () => {
    expect(pkg.dependencies).toEqual({
      '@typescript-eslint/parser': '^8',
      eslint: '^8.57.0',
      typescript: '>=4.8.4 <6.1.0',
    })
  })

  it('LN1 M4-2 eslint stays a peer too, marked optional', () => {
    expect(pkg.peerDependencies).toEqual({ eslint: '^8.57.0 || ^9.0.0 || ^10.0.0' })
    expect(pkg.peerDependenciesMeta).toEqual({ eslint: { optional: true } })
  })

  it('LN1 M4-3 neither eslint nor typescript is a devDependency', () => {
    expect(Object.keys(pkg.devDependencies)).not.toContain('eslint')
    expect(Object.keys(pkg.devDependencies)).not.toContain('typescript')
  })

  it('LN1 M4-4 the ESLint the tests run on is in the range of the dependency', () => {
    expect(require('eslint/package.json').version).toMatch(/^8\./)
  })
})
