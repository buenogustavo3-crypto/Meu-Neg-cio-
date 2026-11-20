#!/usr/bin/env node
/**
 * Gera a PRÉVIA DE TESTES do Meu Negócio: um único HTML com JavaScript e CSS embutidos.
 * Não é o build de produção (para produção use `npm run build`, com Vite).
 *
 * Modos:
 *   --modo=ancora   (padrão) para publicar no claude.ai: navegação por âncora (#agenda) e sem downloads,
 *                   que são as limitações daquele ambiente.
 *   --modo=caminho  igual à produção (/agenda); usado para testes locais de navegação.
 *
 * Uso: node scripts/build-preview.mjs [pasta-de-saída] [--modo=ancora|caminho]
 * Saída: <pasta>/previa.html (conteúdo da página, sem <html>) e <pasta>/index.html (página completa).
 * Requer o esbuild, que já vem com o Vite após `npm install`. Sem node_modules, ESBUILD_PATH e NODE_PATH
 * permitem apontar para outra instalação dos pacotes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const loaded = await import(process.env.ESBUILD_PATH ?? 'esbuild');
const esbuild = loaded.build ? loaded : loaded.default;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outDir = resolve(args.find((a) => !a.startsWith('--')) ?? join(ROOT, 'dist-previa'));
const mode = args.includes('--modo=caminho') ? 'caminho' : 'ancora';

const env = { BASE_URL: '/', MODE: 'production', DEV: false, PROD: true, SSR: false, VITE_PREVIEW_CLAUDE: mode === 'ancora' ? '1' : '' };

const result = await esbuild.build({
  entryPoints: [join(ROOT, 'src/main.tsx')],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2020',
  jsx: 'automatic',
  outdir: outDir,
  alias: { '@': join(ROOT, 'src') },
  // Sem node_modules no projeto (ambientes sem npm), NODE_PATH pode indicar onde estão os pacotes.
  nodePaths: process.env.NODE_PATH ? process.env.NODE_PATH.split(':') : [],
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': JSON.stringify(env) },
  loader: { '.json': 'json' },
  logLevel: 'warning',
});

let js = '';
let css = '';
for (const file of result.outputFiles) {
  if (file.path.endsWith('.js')) js = file.text;
  else if (file.path.endsWith('.css')) css = file.text;
}

const page = `<title>Meu Negócio</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Jost:wght@400;500;600&display=swap">
<style>${css}</style>
<div id="root"></div>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'previa.html'), page);
writeFileSync(
  join(outDir, 'index.html'),
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>${page}</body></html>`,
);
console.log(`Prévia (${mode}) gerada em ${outDir}: JS ${(js.length / 1024).toFixed(0)} KB, CSS ${(css.length / 1024).toFixed(0)} KB`);
