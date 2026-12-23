import { describe, expect, it } from 'vitest';
import { parseFunctionOfX } from './functionOfX';

const at = (latex: string, x: number) => parseFunctionOfX(latex)?.at(x);

describe('parseFunctionOfX', () => {
  it('evaluates functions whose shape is fully known', () => {
    expect(at('y = x^2 - 4', 3)).toBe(5);
    expect(at('f(x) = -x^{2} + 2x + 1', 2)).toBe(1);
    expect(at('y = \\frac{1}{x}', 4)).toBe(0.25);
    expect(at('y = 2\\sin(x)', Math.PI / 2)).toBeCloseTo(2);
    expect(at('y = \\cos 2x + 1', Math.PI / 2)).toBeCloseTo(0);
    expect(at('y = 0,5x', 4)).toBe(2);
    expect(at('y = \\sqrt{x+1}', 8)).toBe(3);
    expect(parseFunctionOfX('s(t) = 5t^2')).toMatchObject({ variable: 't', name: 's' });
  });

  it.each([
    'f(x) = ax^2 + bx + c', 'Q = mc\\Delta t', 'F = ma', 'I = \\frac{U}{R}', 'a^2 + b^2 = c^2', 'y = 5',
    'x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}', '2H_2 + O_2 \\rightarrow 2H_2O', 'y = \\sin^2 x', 'y = (x + 1', '',
  ])('draws nothing for %s', (latex) => {
    expect(parseFunctionOfX(latex)).toBeNull();
  });
});
