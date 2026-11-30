import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import fs from 'fs';
import { dts } from 'rollup-plugin-dts';
import terser from '@rollup/plugin-terser';

const packageJson = require('./package.json');

const plugins = (declarationDir) => [
  typescript({
    tsconfig: './tsconfig.json',
    declarationDir,
  }),
  commonjs(),
  resolve(),
  terser(),
];
const input = './src/index.ts';
const external = (id) => !id.startsWith('\0') && !id.startsWith('.') && !id.startsWith('/');

export default [
  {
    input,
    output: {
      file: packageJson.main,
      format: 'cjs',
      sourcemap: true,
      exports: 'default',
    },
    plugins: plugins('./dist/cjs/dts'),
    external,
  },
  {
    input,
    output: {
      file: packageJson.module,
      format: 'esm',
      sourcemap: true,
    },
    plugins: plugins('./dist/dts'),
    external,
  },
  {
    input: './dist/dts/src/index.d.ts',
    output: [{ file: packageJson.types, format: 'esm' }],
    plugins: [dts(), cjsPackage()],
  },
];

function cjsPackage() {
  return {
    name: 'cjsPackage',
    buildEnd: () => {
      fs.rmSync('./dist/dts', { recursive: true, force: true });
      fs.rmSync('./dist/cjs/dts', { recursive: true, force: true });
      fs.writeFileSync('./dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }));
    },
  };
}
