import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, watchFile } from 'fs';

mkdirSync('dist', { recursive: true });
mkdirSync('dist/content', { recursive: true });

const watch = process.argv.includes('--watch');

const SITES = ['chatgpt', 'claude', 'gemini', 'deepseek', 'grok'];

const swCtx = await esbuild.context({
  entryPoints: ['src/platform/serviceWorker.ts'],
  outfile: 'dist/serviceWorker.js',
  bundle: true,
  format: 'esm',
  target: 'chrome114',
  sourcemap: true,
});

const panelCtx = await esbuild.context({
  entryPoints: ['src/platform/sidePanelHost.ts'],
  outfile: 'dist/panel.js',
  bundle: true,
  format: 'iife',
  target: 'chrome114',
  sourcemap: true,
});

const cssCtx = await esbuild.context({
  entryPoints: ['src/ui/styles/panel.css'],
  outfile: 'dist/panel.css',
  bundle: true,
});

const contentCtxs = await Promise.all(
  SITES.map(site =>
    esbuild.context({
      entryPoints: [`src/content/sites/${site}.ts`],
      outfile: `dist/content/${site}.js`,
      bundle: true,
      format: 'iife',
      target: 'chrome114',
      sourcemap: true,
    }),
  ),
);

// Copy static files (always done once on start)
copyFileSync('src/ui/panel.html', 'dist/panel.html');
copyFileSync('manifest.json', 'dist/manifest.json');

if (watch) {
  await swCtx.watch();
  await panelCtx.watch();
  await cssCtx.watch();
  await Promise.all(contentCtxs.map(ctx => ctx.watch()));

  for (const [src, dest] of [
    ['src/ui/panel.html', 'dist/panel.html'],
    ['manifest.json', 'dist/manifest.json'],
  ]) {
    watchFile(src, () => {
      copyFileSync(src, dest);
      console.log(`Copied ${src} → ${dest}`);
    });
  }

  console.log('Watching for changes — reload the extension after each rebuild…');
} else {
  await swCtx.rebuild();
  await panelCtx.rebuild();
  await cssCtx.rebuild();
  await Promise.all(contentCtxs.map(ctx => ctx.rebuild()));

  await swCtx.dispose();
  await panelCtx.dispose();
  await cssCtx.dispose();
  await Promise.all(contentCtxs.map(ctx => ctx.dispose()));

  console.log('Build complete → dist/');
}
