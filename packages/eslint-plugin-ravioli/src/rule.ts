// One rule of the plugin: the shared analysis, of which it reports its own half.
import { Collected, Options, Report, analyse } from './analysis'
import { Node, SourceCode } from './ast'

export interface Context {
  sourceCode: SourceCode
  options: unknown[]
  report(descriptor: { node: Node; messageId: string; data: Record<string, string> }): void
}

export interface Rule {
  meta: {
    type: 'problem' | 'suggestion'
    docs: { description: string }
    messages: Record<string, string>
    schema: unknown[]
  }
  create(context: Context): Record<string, (node: Node) => void>
}

export function viewRule(half: Report['rule'], meta: Rule['meta']): Rule {
  return {
    meta,
    create(context) {
      const collected: Collected = { imports: [], functions: [], thises: [], loads: [] }
      const keepFunction = (node: Node): void => {
        collected.functions.push(node)
      }
      return {
        ImportDeclaration: node => void collected.imports.push(node),
        ThisExpression: node => void collected.thises.push(node),
        ImportExpression: node => void collected.loads.push(node),
        CallExpression: node => {
          if (node.callee.type === 'Identifier' && node.callee.name === 'require') collected.loads.push(node)
        },
        FunctionDeclaration: keepFunction,
        FunctionExpression: keepFunction,
        ArrowFunctionExpression: keepFunction,
        'Program:exit': () => {
          const options = (context.options[0] ?? {}) as Options
          for (const report of analyse(context.sourceCode, collected, options))
            if (report.rule === half)
              context.report({ node: report.node, messageId: report.messageId, data: report.data })
        },
      }
    },
  }
}
