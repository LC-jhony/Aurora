import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintConfigPrettier from '@electron-toolkit/eslint-config-prettier'
import eslintPluginReact from 'eslint-plugin-react'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import eslintPluginReactRefresh from 'eslint-plugin-react-refresh'

export default defineConfig(
  { ignores: ['**/node_modules', '**/dist', '**/out'] },
  tseslint.configs.recommended,
  eslintPluginReact.configs.flat.recommended,
  eslintPluginReact.configs.flat['jsx-runtime'],
  {
    settings: {
      react: {
        version: 'detect'
      }
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': eslintPluginReactHooks,
      'react-refresh': eslintPluginReactRefresh
    },
    rules: {
      // eslint-plugin-react-hooks v7 marca como error un conjunto de reglas
      // pensadas para el React Compiler (refs, use-memo, preserve-manual-memoization,
      // set-state-in-render, immutability, purity…). Aurora no usa el React Compiler
      // (el plugin react() no carga babel-plugin-react-compiler), así que esas reglas
      // producen falsos positivos contra patrones intencionados (p. ej. el init
      // perezoso del elemento <audio> en una ref, documentado en AGENTS.md).
      // Se mantienen las dos reglas clásicas de corrección y se apagan las del compilador.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // usePlayer se exceptúa: su tipo de retorno es PlayerApi = ReturnType<typeof usePlayer>,
      // anizarlo explícitamente crearía una autorreferencia circular.
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
          allowIIFEs: true,
          allowedNames: ['usePlayer']
        }
      ]
    }
  },
  {
    // Primitivas generadas por shadcn: exportan helpers (*Variants) junto a los
    // componentes y no anotamos tipos de retorno en código generado.
    files: ['src/renderer/src/components/ui/**'],
    rules: {
      'react-refresh/only-export-components': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off'
    }
  },
  eslintConfigPrettier
)
