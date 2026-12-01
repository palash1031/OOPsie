// Runs what the player types into the in-game console, in the page's global
// scope (so `station` works), like Chrome's console. Supports top-level await.
export type EvalResult = { ok: true; value: unknown } | { ok: false; error: unknown };

// Calling eval through a variable makes it an indirect eval: global scope, not this module's.
const globalEval: (code: string) => unknown = eval;

export async function evaluate(code: string): Promise<EvalResult> {
  const trimmed = code.trim().replace(/;\s*$/, '');
  try {
    let value: unknown;
    // `{a: 1}` is an object to a console user, but a block to eval: try it as an expression first.
    const objectLike = /^\{[\s\S]*\}$/.test(trimmed);
    try {
      value = globalEval(objectLike ? '(' + trimmed + ')' : code);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      if (objectLike) value = globalEval(code);
      else if (/\bawait\b/.test(code)) value = globalEval('(async () => (' + trimmed + '))()');
      else throw error;
    }
    if (value instanceof Promise && /\bawait\b/.test(code)) value = await value;
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error };
  }
}
