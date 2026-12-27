// `@warfog/eslint-plugin-ravioli` (`VIEWS-LINT.md`, `LN1`).
import { PURE_MESSAGES, UNVERIFIED_MESSAGES } from './messages'
import { Rule, viewRule } from './rule'

const NAMESPACE = '@warfog/ravioli'

const strings = { type: 'array', items: { type: 'string' } }

const rules: Record<string, Rule> = {
  'pure-view-function': viewRule('pure', {
    type: 'problem',
    docs: { description: 'a view function reads its item and the value given by `with`, and nothing that changes' },
    messages: PURE_MESSAGES,
    schema: [{ type: 'object', properties: { allowGlobals: strings }, additionalProperties: false }],
  }),
  'unverified-view-function': viewRule('unverified', {
    type: 'suggestion',
    docs: { description: 'what a view function runs and this plugin cannot read is reported for review' },
    messages: UNVERIFIED_MESSAGES,
    schema: [
      {
        type: 'object',
        properties: { verified: { type: 'object', additionalProperties: strings } },
        additionalProperties: false,
      },
    ],
  }),
}

const plugin = {
  meta: { name: '@warfog/eslint-plugin-ravioli', version: require('../package.json').version as string },
  rules,
  configs: {} as Record<string, unknown>,
}

plugin.configs.recommended = {
  plugins: { [NAMESPACE]: plugin },
  rules: {
    [`${NAMESPACE}/pure-view-function`]: 'error',
    [`${NAMESPACE}/unverified-view-function`]: 'warn',
  },
}

export = plugin
