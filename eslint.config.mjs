import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
export default [
  {ignores:['dist/**','node_modules/**','prisma/migrations/**']},
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {files:['tests/**/*.mjs'],languageOptions:{globals:{fetch:'readonly',console:'readonly'}}},
  {files:['**/*.ts','**/*.tsx'],rules:{'@typescript-eslint/no-explicit-any':'off','@typescript-eslint/no-unused-vars':'off','no-undef':'off'}},
];
