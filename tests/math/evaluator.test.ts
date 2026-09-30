import { describe, it, expect } from 'vitest';
import { MathEvaluator } from '../../src/math/evaluator';

describe('MathEvaluator', () => {
  it('correctly evaluates standard BODMAS expression (18 + 4 * 3 = 30)', () => {
    const evaluator = new MathEvaluator();
    const result = evaluator.evaluate('18 + 4 * 3 =');

    expect(result.success).toBe(true);
    expect(result.value).toBe(30);
    expect(result.formatted).toBe('30');
  });

  it('handles division by zero by returning clean Undefined as mandated by PS', () => {
    const evaluator = new MathEvaluator();

    // Direct division by zero
    const res1 = evaluator.evaluate('18 / 0 =');
    expect(res1.formatted).toBe('Undefined');

    // Expression resulting in zero denominator: 10 / (5 - 5)
    const res2 = evaluator.evaluate('10 / (5 - 5) =');
    expect(res2.formatted).toBe('Undefined');
  });

  it('correctly handles float rounding precision (0.1 + 0.2 = 0.3)', () => {
    const evaluator = new MathEvaluator();
    const result = evaluator.evaluate('0.1 + 0.2 =');

    expect(result.success).toBe(true);
    expect(result.formatted).toBe('0.3');
  });

  it('supports negative numbers and unary operators', () => {
    const evaluator = new MathEvaluator();
    const result = evaluator.evaluate('-15 + 20 * -2 =');

    // -15 + (20 * -2) = -15 - 40 = -55
    expect(result.success).toBe(true);
    expect(result.value).toBe(-55);
    expect(result.formatted).toBe('-55');
  });

  it('supports exponentiation (power ^)', () => {
    const evaluator = new MathEvaluator();
    const result = evaluator.evaluate('2 ^ 4 + 3 =');

    expect(result.success).toBe(true);
    expect(result.value).toBe(19);
    expect(result.formatted).toBe('19');
  });

  it('handles variable assignment and subsequent variable evaluation', () => {
    const evaluator = new MathEvaluator();

    // Step 1: Assign variable
    const assignRes = evaluator.evaluate('x = 25');
    expect(assignRes.success).toBe(true);
    expect(assignRes.isAssignment).toBe(true);
    expect(assignRes.value).toBe(25);
    expect(evaluator.getVariable('x')).toBe(25);

    // Step 2: Use in expression
    const useRes = evaluator.evaluate('x * 4 - 10 =');
    expect(useRes.success).toBe(true);
    expect(useRes.value).toBe(90);
    expect(useRes.formatted).toBe('90');
  });

  it('gracefully handles malformed syntax without throwing unhandled exceptions', () => {
    const evaluator = new MathEvaluator();

    const res1 = evaluator.evaluate('18 + * 3 =');
    expect(res1.success).toBe(false);
    expect(res1.formatted).toBe('Error');

    const res2 = evaluator.evaluate('');
    expect(res2.success).toBe(false);
  });
});
