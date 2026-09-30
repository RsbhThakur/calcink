export type TokenType =
  | 'NUMBER'
  | 'PLUS'
  | 'MINUS'
  | 'MULTIPLY'
  | 'DIVIDE'
  | 'POWER'
  | 'LPAREN'
  | 'RPAREN'
  | 'EQUALS'
  | 'VARIABLE'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  numValue?: number;
  position: number;
}

export type ASTNode =
  | { type: 'Number'; value: number }
  | { type: 'Variable'; name: string }
  | { type: 'UnaryOp'; operator: '+' | '-'; operand: ASTNode }
  | { type: 'BinaryOp'; operator: '+' | '-' | '*' | '/' | '^'; left: ASTNode; right: ASTNode }
  | { type: 'Assignment'; variable: string; expression: ASTNode };

export interface MathEvaluationResult {
  success: boolean;
  value?: number;
  formatted: string;
  error?: string;
  isAssignment?: boolean;
  variableName?: string;
}

export interface VariableScope {
  [key: string]: number;
}
