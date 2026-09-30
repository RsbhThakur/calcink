import type { Token } from './types';

export class MathLexer {
  private input: string;
  private pos: number = 0;
  private length: number;

  constructor(input: string) {
    this.input = input;
    this.length = input.length;
  }

  public tokenize(): Token[] {
    const tokens: Token[] = [];

    while (this.pos < this.length) {
      const char = this.input[this.pos];

      // Skip whitespace
      if (/\s/.test(char)) {
        this.pos++;
        continue;
      }

      // Numbers (integers or floating decimals)
      if (/\d/.test(char) || (char === '.' && this.peekIsDigit())) {
        tokens.push(this.readNumber());
        continue;
      }

      // Operators and Symbols
      switch (char) {
        case '+':
          tokens.push({ type: 'PLUS', value: '+', position: this.pos++ });
          break;
        case '-':
        case '−': // unicode minus
        case '–': // en-dash
          tokens.push({ type: 'MINUS', value: '-', position: this.pos++ });
          break;
        case '*':
        case '×': // unicode multiply
        case '✕':
        case 'x': // Note: 'x' could be variable or multiply; if adjacent to numbers or in expression context
        case 'X':
          // Distinguish between variable 'x' and multiply operator
          if (this.isLikelyMultiply(tokens)) {
            tokens.push({ type: 'MULTIPLY', value: '*', position: this.pos++ });
          } else {
            tokens.push({ type: 'VARIABLE', value: 'x', position: this.pos++ });
          }
          break;
        case '/':
        case '÷': // unicode divide
          tokens.push({ type: 'DIVIDE', value: '/', position: this.pos++ });
          break;
        case '^':
          tokens.push({ type: 'POWER', value: '^', position: this.pos++ });
          break;
        case '(':
          tokens.push({ type: 'LPAREN', value: '(', position: this.pos++ });
          break;
        case ')':
          tokens.push({ type: 'RPAREN', value: ')', position: this.pos++ });
          break;
        case '=':
          tokens.push({ type: 'EQUALS', value: '=', position: this.pos++ });
          break;
        default:
          // Variables (e.g., y, z, a, b, etc.)
          if (/[a-zA-Z]/.test(char)) {
            const varName = char.toLowerCase();
            tokens.push({ type: 'VARIABLE', value: varName, position: this.pos++ });
          } else {
            // Unrecognized character: advance to avoid infinite loop
            this.pos++;
          }
          break;
      }
    }

    tokens.push({ type: 'EOF', value: '', position: this.pos });
    return tokens;
  }

  private peekIsDigit(): boolean {
    if (this.pos + 1 >= this.length) return false;
    return /\d/.test(this.input[this.pos + 1]);
  }

  private isLikelyMultiply(tokens: Token[]): boolean {
    const prevToken = tokens[tokens.length - 1];
    if (!prevToken) return false;
    // If preceded by a number or closing parenthesis, 'x' or 'X' is very likely a multiply operator
    return prevToken.type === 'NUMBER' || prevToken.type === 'RPAREN' || prevToken.type === 'VARIABLE';
  }

  private readNumber(): Token {
    const start = this.pos;
    let hasDot = false;

    while (this.pos < this.length) {
      const c = this.input[this.pos];
      if (/\d/.test(c)) {
        this.pos++;
      } else if (c === '.' && !hasDot) {
        hasDot = true;
        this.pos++;
      } else {
        break;
      }
    }

    const rawStr = this.input.substring(start, this.pos);
    const numValue = parseFloat(rawStr);

    return {
      type: 'NUMBER',
      value: rawStr,
      numValue: isNaN(numValue) ? 0 : numValue,
      position: start,
    };
  }
}
