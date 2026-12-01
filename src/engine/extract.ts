// Finds every function the station app defines (station.x = function..., or
// methods inside station.x = { ... }) and where it sits in the file. The grader
// uses this to say which function a player's edit touched, and to tell edits
// inside functions apart from edits to the rest of the file.
// Runs in Node (build step, unit tests) and in the browser, so it has no DOM deps.
import { parse } from 'acorn';

export type FunctionMap = Record<string, string>;

export interface FunctionSpan {
  path: string;
  start: number;
  end: number;
}

type AnyNode = { type: string; start: number; end: number; [key: string]: any };

function memberPath(node: AnyNode): string | null {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    const object = memberPath(node.object);
    return object ? object + '.' + node.property.name : null;
  }
  return null;
}

const isFunction = (node: AnyNode) =>
  node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression';

/** Spans of every station function, in source order. Throws if the source doesn't parse. */
export function functionSpans(source: string, root = 'station'): FunctionSpan[] {
  const program = parse(source, { ecmaVersion: 'latest', sourceType: 'script' }) as unknown as AnyNode;
  const spans: FunctionSpan[] = [];

  const visitObject = (path: string, object: AnyNode) => {
    for (const prop of object.properties as AnyNode[]) {
      if (prop.type !== 'Property' || prop.computed) continue;
      const key = prop.key.type === 'Identifier' ? prop.key.name : String(prop.key.value);
      const childPath = path + '.' + key;
      if (prop.method && isFunction(prop.value)) {
        // V8 prints methods from the key (including async/*), e.g. "async send(message) {...}".
        spans.push({ path: childPath, start: prop.start, end: prop.end });
      } else if (prop.kind === 'init' && isFunction(prop.value)) {
        spans.push({ path: childPath, start: prop.value.start, end: prop.value.end });
      } else if (prop.kind === 'init' && prop.value.type === 'ObjectExpression') {
        visitObject(childPath, prop.value);
      }
    }
  };

  for (const statement of program.body as AnyNode[]) {
    if (statement.type !== 'ExpressionStatement') continue;
    const expression = statement.expression;
    if (expression.type !== 'AssignmentExpression' || expression.operator !== '=') continue;
    const path = memberPath(expression.left)?.replace(/^window\./, '');
    if (!path || (path !== root && !path.startsWith(root + '.'))) continue;
    if (isFunction(expression.right)) spans.push({ path, start: expression.right.start, end: expression.right.end });
    else if (expression.right.type === 'ObjectExpression') visitObject(path, expression.right);
  }
  return spans;
}

/** Source text of every station function, keyed by path. Matches V8's Function.prototype.toString. */
export function extractFunctions(source: string, root = 'station'): FunctionMap {
  const found: FunctionMap = {};
  for (const span of functionSpans(source, root)) found[span.path] = source.slice(span.start, span.end);
  return found;
}

/** The file with every station function body replaced by a placeholder: what's left is top-level code. */
export function outsideFunctions(source: string, root = 'station'): string {
  let out = '';
  let cursor = 0;
  for (const span of functionSpans(source, root)) {
    out += source.slice(cursor, span.start) + '__station_fn__';
    cursor = span.end;
  }
  return out + source.slice(cursor);
}
