import { describe, it, expect } from 'vitest';
import { MathLexer } from '../../src/math/lexer';

describe('MathLexer', () => {
  it('tokenizes single-digit and multi-digit integers', () => {
    const lexer = new MathLexer('18 + 420');
    const tokens = lexer.tokenize();

    expect(tokens[0]).toEqual({ type: 'NUMBER', value: '18', numValue: 18, position: 0 });
    expect(tokens[1]).toEqual({ type: 'PLUS', value: '+', position: 3 });
    expect(tokens[2]).toEqual({ type: 'NUMBER', value: '420', numValue: 420, position: 5 });
    expect(tokens[3].type).toBe('EOF');
  });

  it('tokenizes floating-point decimals with leading and trailing dots', () => {
    const lexer = new MathLexer('3.1415 + .5');
    const tokens = lexer.tokenize();

    expect(tokens[0].value).toBe('3.1415');
    expect(tokens[0].numValue).toBe(3.1415);
    expect(tokens[1].type).toBe('PLUS');
    expect(tokens[2].value).toBe('.5');
    expect(tokens[2].numValue).toBe(0.5);
  });

  it('handles standard and unicode arithmetic operators (+, −, ×, ÷, ^)', () => {
    const lexer = new MathLexer('10 × 4 ÷ 2 − 5 + 3 ^ 2');
    const tokens = lexer.tokenize();

    const types = tokens.map(t => t.type);
    expect(types).toEqual([
      'NUMBER',
      'MULTIPLY',
      'NUMBER',
      'DIVIDE',
      'NUMBER',
      'MINUS',
      'NUMBER',
      'PLUS',
      'NUMBER',
      'POWER',
      'NUMBER',
      'EOF',
    ]);
  });

  it('tokenizes parentheses and terminal equals sign', () => {
    const lexer = new MathLexer('(18 + 4) * 3 =');
    const tokens = lexer.tokenize();

    const types = tokens.map(t => t.type);
    expect(types).toEqual([
      'LPAREN',
      'NUMBER',
      'PLUS',
      'NUMBER',
      'RPAREN',
      'MULTIPLY',
      'NUMBER',
      'EQUALS',
      'EOF',
    ]);
  });

  it('distinguishes between variable x and multiplication operator x', () => {
    // When preceded by number: 4 x 3 -> multiply
    const lexer1 = new MathLexer('4 x 3');
    const tokens1 = lexer1.tokenize();
    expect(tokens1[1].type).toBe('MULTIPLY');

    // When at start: x = 10 -> variable
    const lexer2 = new MathLexer('x = 10');
    const tokens2 = lexer2.tokenize();
    expect(tokens2[0].type).toBe('VARIABLE');
    expect(tokens2[0].value).toBe('x');
  });
});
