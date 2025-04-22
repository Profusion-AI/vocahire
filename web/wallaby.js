import jestConfig from './jest.config.js';

export default function wallabyConfig() {
  return {
    files: [
      'src/**/*.{js,jsx,ts,tsx}',
      'pages/**/*.{js,jsx,ts,tsx}',
      'prisma/**/*.ts',
      'public/**/*',
      'jest.setup.js',
      '!**/*.test.{js,jsx,ts,tsx}',
      '!**/*.spec.{js,jsx,ts,tsx}',
      '!node_modules/**',
      '!coverage/**',
      '!test-results/**',
      '!**/.next/**'
    ],
    tests: [
      'src/**/*.{test,spec}.{js,jsx,ts,tsx}',
      'test/**/*.{test,spec}.{js,jsx,ts,tsx}',
      'src/__tests__/**/*.{js,jsx,ts,tsx}'
    ],
    env: {
      type: 'node',
      runner: 'node'
    },
    testFramework: 'jest',
    setup() {
      process.env.NODE_ENV = 'test';
    },
    hints: {
      jest: {
        config: jestConfig
      },
      config: jestConfig
    }
  };
};
