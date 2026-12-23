/** A formula that defines one function of one variable with numbers only, ready to be evaluated. */
export interface PlottableFunction {
  /** The variable on the horizontal axis. */
  variable: string;
  /** The name on the vertical axis: "y", "f"... */
  name: string;
  at: (value: number) => number;
}

type Node = (value: number) => number;

const FUNCTIONS: Record<string, (value: number) => number> = {
  '\\sin': Math.sin,
  '\\cos': Math.cos,
  '\\tan': Math.tan,
  '\\ln': Math.log,
  '\\log': Math.log10,
};

/**
 * Reads LaTeX such as `y = x^2 - 4` or `f(x) = 2\sin(x)`. Anything else (letters as coefficients, equations,
 * chemical or physical formulas) gives null: a graph is drawn only when its real shape is known.
 */
export function parseFunctionOfX(latex: string | undefined): PlottableFunction | null {
  const source = (latex ?? '')
    .replace(/\\(left|right|displaystyle|quad|qquad)|\\[,;:! ]|\s|\$/g, '')
    .replace(/\{,\}/g, '.')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\\(cdot|times)/g, '*')
    .replace(/\\dfrac|\\tfrac/g, '\\frac');
  const head = /^(?:([a-zA-Z])\(([a-z])\)|(y))=/.exec(source);
  if (!head) return null;
  const variable = head[2] ?? 'x';
  const body = source.slice(head[0].length);
  const tokens = body.match(/\d+(?:\.\d+)?|\\[a-zA-Z]+|[a-zA-Z]|[-+*/^(){}]|./g) ?? [];
  let position = 0;
  let usesVariable = false;

  const peek = () => tokens[position];
  const take = (expected?: string) => {
    const token = tokens[position++];
    if (token === undefined || (expected !== undefined && token !== expected)) throw new Error('not a plain function');
    return token;
  };
  const startsFactor = (token: string | undefined) => token !== undefined && !/^[-+*/^)}]$/.test(token);

  const sum = (): Node => {
    const sign = peek() === '-' || peek() === '+' ? take() : '+';
    const first = product();
    let left: Node = sign === '-' ? (v) => -first(v) : first;
    while (peek() === '+' || peek() === '-') {
      const minus = take() === '-';
      const before = left;
      const right = product();
      left = (v) => (minus ? before(v) - right(v) : before(v) + right(v));
    }
    return left;
  };
  const product = (): Node => {
    let left = power();
    while (peek() === '*' || peek() === '/' || startsFactor(peek())) {
      const divide = peek() === '/';
      if (peek() === '*' || divide) take();
      const before = left;
      const right = power();
      left = (v) => (divide ? before(v) / right(v) : before(v) * right(v));
    }
    return left;
  };
  const power = (): Node => {
    const base = atom();
    if (peek() !== '^') return base;
    take();
    const exponent = atom();
    return (v) => base(v) ** exponent(v);
  };
  const group = (): Node => {
    const close = take() === '(' ? ')' : '}';
    const inside = sum();
    take(close);
    return inside;
  };
  const atom = (): Node => {
    const token = peek();
    if (token === '(' || token === '{') return group();
    take();
    if (/^\d/.test(token)) return () => Number(token);
    if (token === variable) {
      usesVariable = true;
      return (v) => v;
    }
    if (token === '\\pi') return () => Math.PI;
    if (token === 'e') return () => Math.E;
    if (token === '\\sqrt' && peek() === '{') {
      const inside = group();
      return (v) => Math.sqrt(inside(v));
    }
    if (token === '\\frac' && peek() === '{') {
      const top = group();
      if (peek() !== '{') throw new Error('not a plain function');
      const bottom = group();
      return (v) => top(v) / bottom(v);
    }
    const apply = FUNCTIONS[token];
    // `\sin^2 x` and `\log_2 x` are left out: their first token after the name is not an argument.
    if (!apply || !startsFactor(peek())) throw new Error('not a plain function');
    const argument = peek() === '(' || peek() === '{' ? group() : product();
    return (v) => apply(argument(v));
  };

  try {
    const at = sum();
    return position === tokens.length && usesVariable ? { variable, name: head[1] ?? 'y', at } : null;
  } catch {
    return null;
  }
}
