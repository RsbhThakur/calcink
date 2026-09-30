import type { Token, ASTNode } from './types';

export class MathParser {
  private tokens: Token[];
  private current: number = 0;

  constructor(tokens: Token[]) {
    // Strip trailing equals if it is a calculation trigger (e.g. "18 + 4 * 3 =")
    this.tokens = this.filterTokens(tokens);
  }

  private filterTokens(tokens: Token[]): Token[] {
    const clean = [...tokens];
    // If the expression ends with an equals before EOF, e.g. [18, +, 4, =, EOF]
    // Check if it is an evaluation trigger or assignment
    if (clean.length >= 2 && clean[clean.length - 2].type === 'EQUALS') {
      // Check if it's variable assignment like "x = 5"
      // If it's "x = 5 =", strip the last '='
      const equalsCount = clean.filter(t => t.type === 'EQUALS').length;
      if (equalsCount > 1 || (equalsCount === 1 && clean[0].type !== 'VARIABLE')) {
        clean.splice(clean.length - 2, 1);
      }
    }
    return clean;
  }

  public parse(): ASTNode {
    if (this.isAtEnd()) {
      throw new Error('Empty expression');
    }

    // Check for variable assignment: e.g. "x = 10 + 5"
    if (this.peek().type === 'VARIABLE' && this.peekNext()?.type === 'EQUALS') {
      const varToken = this.advance();
      this.advance(); // consume '='
      const expr = this.parseExpression();
      return {
        type: 'Assignment',
        variable: varToken.value,
        expression: expr,
      };
    }

    return this.parseExpression();
  }

  // Precedence level 1: Addition and Subtraction
  private parseExpression(): ASTNode {
    let node = this.parseTerm();

    while (this.match('PLUS', 'MINUS')) {
      const operator = this.previous().type === 'PLUS' ? '+' : '-';
      const right = this.parseTerm();
      node = {
        type: 'BinaryOp',
        operator,
        left: node,
        right,
      };
    }

    return node;
  }

  // Precedence level 2: Multiplication and Division
  private parseTerm(): ASTNode {
    let node = this.parseFactor();

    while (this.match('MULTIPLY', 'DIVIDE')) {
      const operator = this.previous().type === 'MULTIPLY' ? '*' : '/';
      const right = this.parseFactor();
      node = {
        type: 'BinaryOp',
        operator,
        left: node,
        right,
      };
    }

    return node;
  }

  // Precedence level 3: Exponentiation (Power ^)
  private parseFactor(): ASTNode {
    let node = this.parseUnary();

    if (this.match('POWER')) {
      const right = this.parseFactor(); // Right-associative
      node = {
        type: 'BinaryOp',
        operator: '^',
        left: node,
        right,
      };
    }

    return node;
  }

  // Precedence level 4: Unary operators (+ or -)
  private parseUnary(): ASTNode {
    if (this.match('MINUS')) {
      const operand = this.parseUnary();
      return {
        type: 'UnaryOp',
        operator: '-',
        operand,
      };
    }
    if (this.match('PLUS')) {
      return this.parseUnary();
    }

    return this.parsePrimary();
  }

  // Precedence level 5: Primary (numbers, variables, parenthesized expressions)
  private parsePrimary(): ASTNode {
    if (this.match('NUMBER')) {
      return {
        type: 'Number',
        value: this.previous().numValue ?? 0,
      };
    }

    if (this.match('VARIABLE')) {
      return {
        type: 'Variable',
        name: this.previous().value,
      };
    }

    if (this.match('LPAREN')) {
      const node = this.parseExpression();
      if (!this.match('RPAREN')) {
        throw new Error("Missing closing parenthesis ')'");
      }
      return node;
    }

    throw new Error(`Unexpected token '${this.peek().value || this.peek().type}' at position ${this.peek().position}`);
  }

  private match(...types: Token['type'][]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private check(type: Token['type']): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  private peek(): Token {
    return this.tokens[this.current] || { type: 'EOF', value: '', position: -1 };
  }

  private peekNext(): Token | undefined {
    return this.tokens[this.current + 1];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }
}
