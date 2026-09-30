import type { ASTNode, MathEvaluationResult, VariableScope } from './types';
import { MathLexer } from './lexer';
import { MathParser } from './parser';

export class MathEvaluator {
  private variables: VariableScope = {};

  constructor(initialScope: VariableScope = {}) {
    this.variables = { ...initialScope };
  }

  public setVariable(name: string, value: number): void {
    this.variables[name.toLowerCase()] = value;
  }

  public getVariable(name: string): number | undefined {
    return this.variables[name.toLowerCase()];
  }

  public clearVariables(): void {
    this.variables = {};
  }

  public getScope(): VariableScope {
    return { ...this.variables };
  }

  public evaluate(rawExpression: string): MathEvaluationResult {
    const trimmed = rawExpression.trim();
    if (!trimmed) {
      return { success: false, formatted: '', error: 'Empty expression' };
    }

    try {
      const lexer = new MathLexer(trimmed);
      const tokens = lexer.tokenize();

      // If expression is only "=", ignore
      if (tokens.length <= 1 || (tokens.length === 2 && tokens[0].type === 'EQUALS')) {
        return { success: false, formatted: '', error: 'Incomplete expression' };
      }

      const parser = new MathParser(tokens);
      const ast = parser.parse();

      if (ast.type === 'Assignment') {
        const val = this.evaluateNode(ast.expression);
        if (isNaN(val) || !isFinite(val)) {
          return { success: true, formatted: 'Undefined', error: 'Invalid value' };
        }
        this.setVariable(ast.variable, val);
        const formatted = this.formatNumber(val);
        return {
          success: true,
          value: val,
          formatted,
          isAssignment: true,
          variableName: ast.variable,
        };
      }

      const value = this.evaluateNode(ast);

      if (isNaN(value) || !isFinite(value)) {
        return {
          success: true, // evaluated successfully to "Undefined" as required by PS
          formatted: 'Undefined',
          error: 'Division by zero or invalid operation',
        };
      }

      const formatted = this.formatNumber(value);
      return {
        success: true,
        value,
        formatted,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Syntax Error';
      return {
        success: false,
        formatted: 'Error',
        error: message,
      };
    }
  }

  private evaluateNode(node: ASTNode): number {
    switch (node.type) {
      case 'Number':
        return node.value;

      case 'Variable': {
        const val = this.getVariable(node.name);
        if (val === undefined) {
          throw new Error(`Undefined variable '${node.name}'`);
        }
        return val;
      }

      case 'UnaryOp': {
        const operand = this.evaluateNode(node.operand);
        return node.operator === '-' ? -operand : operand;
      }

      case 'BinaryOp': {
        const left = this.evaluateNode(node.left);
        const right = this.evaluateNode(node.right);

        switch (node.operator) {
          case '+':
            return left + right;
          case '-':
            return left - right;
          case '*':
            return left * right;
          case '/':
            // Explicit check for division by zero
            if (Math.abs(right) < 1e-15) {
              return NaN; // signals "Undefined"
            }
            return left / right;
          case '^':
            return Math.pow(left, right);
          default:
            throw new Error(`Unsupported operator '${(node as { operator: string }).operator}'`);
        }
      }

      default:
        throw new Error('Unknown AST node type');
    }
  }

  public formatNumber(num: number): string {
    if (isNaN(num) || !isFinite(num)) {
      return 'Undefined';
    }

    // Clean floating precision issues: e.g. 0.1 + 0.2 = 0.3
    const rounded = Number(Math.round(Number(num + 'e+10')) + 'e-10');
    
    // If it's effectively an integer
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
      return Math.round(rounded).toString();
    }

    // Floating format up to 6 decimal places, omitting trailing zeros
    return rounded.toFixed(6).replace(/\.?0+$/, '');
  }
}
