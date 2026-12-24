import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'out', 'shots', 'node_modules', 'tools'] },
  js.configs.recommended,
  ...ts.configs.recommended,
);
