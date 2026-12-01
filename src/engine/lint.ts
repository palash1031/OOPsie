// Spots code that hides a symptom instead of fixing it. Only findings that are
// new compared to the original function count, so existing code isn't blamed.
import { parse } from 'acorn';

export interface LintFinding {
  rule: 'empty-catch' | 'literal-fallback' | 'hardcoded-return' | 'unparseable';
  message: string;
  site?: string;
}

type AnyNode = { type: string; start: number; end: number; [key: string]: any };

/** Parses a function's source, which may be a method ("send(m) {...}"), or a whole file. */
export function parseFunctionSource(source: string): AnyNode | null {
  for (const code of ['(' + source + ')', '({' + source + '})', '({ async ' + source + '})', source]) {
    try {
      return parse(code, { ecmaVersion: 'latest' }) as unknown as AnyNode;
    } catch {
      // try the next wrapping
    }
  }
  return null;
}

function walk(node: unknown, visit: (node: AnyNode) => void) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  const typed = node as AnyNode;
  if (typeof typed.type === 'string') visit(typed);
  for (const key of Object.keys(typed)) {
    if (key === 'start' || key === 'end' || key === 'loc') continue;
    walk(typed[key], visit);
  }
}

function findings(source: string): LintFinding[] {
  const ast = parseFunctionSource(source);
  if (!ast) return [{ rule: 'unparseable', message: 'Could not read this function' }];
  const out: LintFinding[] = [];
  walk(ast, (node) => {
    if (node.type === 'CatchClause' && node.body.body.length === 0) {
      out.push({ rule: 'empty-catch', message: 'Swallows errors with an empty catch' });
    }
    if (node.type === 'LogicalExpression' && (node.operator === '||' || node.operator === '??') && node.right.type === 'Literal') {
      out.push({ rule: 'literal-fallback', message: 'Falls back to a hardcoded ' + JSON.stringify(node.right.value) });
    }
    const fn = node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression' ? node : null;
    if (fn && fn.body.type === 'BlockStatement' && fn.body.body.length === 1) {
      const only = fn.body.body[0];
      if (only.type === 'ReturnStatement' && only.argument?.type === 'Literal') {
        out.push({ rule: 'hardcoded-return', message: 'Always returns ' + JSON.stringify(only.argument.value) });
      }
    }
  });
  return out;
}

/** Findings that appear in the new source but not the original. */
export function newMaskingFindings(original: string, current: string): LintFinding[] {
  const before = findings(original).map((f) => f.rule + ':' + f.message);
  const remaining = [...before];
  return findings(current).filter((f) => {
    const key = f.rule + ':' + f.message;
    const index = remaining.indexOf(key);
    if (index >= 0) {
      remaining.splice(index, 1);
      return false;
    }
    return true;
  });
}
