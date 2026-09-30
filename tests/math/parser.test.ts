import { describe, it, expect } from 'vitest';
import { MathLexer } from '../../src/math/lexer';
import { MathParser } from '../../src/math/parser';

describe('MathParser', () => {
  it('enforces BODMAS/PEMDAS precedence (multiplication over addition)', () => {
    // 18 + 4 * 3 should parse as 18 + (4 * 3)
    const tokens = new MathLexer('18 + 4 * 3').tokenize();
    const parser = new MathParser(tokens);
    const ast = parser.parse();

    expect(ast.type).toBe('BinaryOp');
    if (ast.type === 'BinaryOp') {
      expect(ast.operator).toBe('+');
      expect(ast.left).toEqual({ type: 'Number', value: 18 });
      expect(ast.right).toEqual({
        type: 'BinaryOp',
        operator: '*',
        left: { type: 'Number', value: 4 },
        right: { type: 'Number', value: 3 },
      });
    }
  });

  it('respects parentheses overriding standard precedence', () => {
    // (18 + 4) * 3
    const tokens = new MathLexer('(18 + 4) * 3').tokenize();
    const parser = new MathParser(tokens);
    const ast = parser.parse();

    expect(ast.type).toBe('BinaryOp');
    if (ast.type === 'BinaryOp') {
      expect(ast.operator).toBe('*');
      expect(ast.left).toEqual({
        type: 'BinaryOp',
        operator: '+',
        left: { type: 'Number', value: 18 },
        right: { type: 'Number', value: 4 },
      });
      expect(ast.right).toEqual({ type: 'Number', value: 3 });
    }
  });

  it('parses unary minus expressions', () => {
    const tokens = new MathLexer('-5 + 3').tokenize();
    const parser = new MathParser(tokens);
    const ast = parser.parse();

    expect(ast.type).toBe('BinaryOp');
    if (ast.type === 'BinaryOp') {
      expect(ast.operator).toBe('+');
      expect(ast.left).toEqual({
        type: 'UnaryOp',
        operator: '-',
        operand: { type: 'Number', value: 5 },
      });
      expect(ast.right).toEqual({ type: 'Number', value: 3 });
    }
  });

  it('parses variable assignment statements', () => {
    const tokens = new MathLexer('x = 10 + 5').tokenize();
    const parser = new MathParser(tokens);
    const ast = parser.parse();

    expect(ast.type).toBe('Assignment');
    if (ast.type === 'Assignment') {
      expect(ast.variable).toBe('x');
      expect(ast.expression.type).toBe('BinaryOp');
    }
  });

  it('throws helpful syntax error on unmatched parenthesis', () => {
    const tokens = new MathLexer('(18 + 4 * 3').tokenize();
    const parser = new MathParser(tokens);
    expect(() => parser.parse()).toThrowError(/Missing closing parenthesis/);
  });
});
