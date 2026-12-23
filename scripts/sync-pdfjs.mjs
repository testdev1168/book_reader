import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'node_modules', 'pdfjs-dist');
const target = join(root, 'vendor', 'pdfjs');
const packageJson = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
copyFileSync(join(source, 'legacy', 'build', 'pdf.min.mjs'), join(target, 'pdf.mjs'));
copyFileSync(join(source, 'legacy', 'build', 'pdf.worker.min.mjs'), join(target, 'pdf.worker.mjs'));
cpSync(join(source, 'cmaps'), join(target, 'cmaps'), { recursive: true });
cpSync(join(source, 'standard_fonts'), join(target, 'standard_fonts'), { recursive: true });
copyFileSync(join(source, 'LICENSE'), join(target, 'LICENSE'));
writeFileSync(join(target, 'VERSION'), `${packageJson.version}\n`);
