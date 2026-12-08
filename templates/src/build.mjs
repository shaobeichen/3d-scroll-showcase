/**
 * 打包：esbuild 把 three.js + GLB 全部内联进一个 index.html。
 * GLB 走 dataurl loader —— 这是「双击就能看、不依赖服务器」的关键。
 *
 *   node src/build.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const ESBUILD = path.join(ROOT, 'node_modules/.bin/esbuild');

// 缺模型时给一句人话，而不是让 esbuild 抛 "Could not resolve ../model/model.glb"
const glbs = fs.existsSync(path.join(ROOT, 'model'))
  ? fs.readdirSync(path.join(ROOT, 'model')).filter(f => /\.glb$|\.gltf$/.test(f))
  : [];
if (!glbs.length) {
  console.error('\n[缺少模型] 把模型放到 templates/model/model.glb 再构建：');
  console.error('  cp /path/to/your.glb model/model.glb\n');
  process.exit(1);
}
if (!fs.existsSync(ESBUILD)) {
  console.error('\n[缺少依赖] 先在 templates/ 里 npm install\n');
  process.exit(1);
}

execFileSync(ESBUILD, [
  path.join(ROOT, 'src/app.js'),
  '--bundle', '--minify', '--format=iife', '--target=es2020',
  '--loader:.glb=dataurl',
  `--outfile=${path.join(ROOT, 'src/bundle.js')}`,
], { stdio: 'inherit', cwd: ROOT });

const bundle = fs.readFileSync(path.join(ROOT, 'src/bundle.js'), 'utf8');
const shell = fs.readFileSync(path.join(ROOT, 'src/shell.html'), 'utf8');
// </script 必须转义，否则内联脚本会被提前闭合
const out = shell.replace('/*__BUNDLE__*/', () => bundle.split('</script').join('<\\/script'));
fs.writeFileSync(path.join(ROOT, 'index.html'), out);

const mb = n => (n / 1048576).toFixed(2) + ' MB';
console.log('bundle', mb(bundle.length));
console.log('index ', mb(fs.statSync(path.join(ROOT, 'index.html')).size));
