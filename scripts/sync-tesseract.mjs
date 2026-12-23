import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'node_modules', 'tesseract.js');
const coreSource = join(root, 'node_modules', 'tesseract.js-core');
const target = join(root, 'vendor', 'tesseract');
const languageTarget = join(target, 'lang-data');
const languageVersion = '4.1.0';
const packageJson = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
const corePackageJson = JSON.parse(readFileSync(join(coreSource, 'package.json'), 'utf8'));

rmSync(target, { recursive: true, force: true });
mkdirSync(languageTarget, { recursive: true });
copyFileSync(join(source, 'dist', 'tesseract.esm.min.js'), join(target, 'tesseract.esm.min.js'));
copyFileSync(join(source, 'dist', 'worker.min.js'), join(target, 'worker.min.js'));
copyFileSync(join(coreSource, 'tesseract-core-lstm.wasm.js'), join(target, 'tesseract-core-lstm.wasm.js'));
copyFileSync(join(coreSource, 'tesseract-core-simd-lstm.wasm.js'), join(target, 'tesseract-core-simd-lstm.wasm.js'));
copyFileSync(join(source, 'LICENSE.md'), join(target, 'LICENSE'));
copyFileSync(join(coreSource, 'LICENSE'), join(target, 'CORE_LICENSE'));
copyFileSync(join(source, 'dist', 'worker.min.js.LICENSE.txt'), join(target, 'WORKER_LICENSE.txt'));

for (const language of ['kor', 'eng']) {
  const url = `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${languageVersion}/${language}.traineddata`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${language} language data: ${response.status}`);
  }
  writeFileSync(join(languageTarget, `${language}.traineddata`), Buffer.from(await response.arrayBuffer()));
}

const licenseResponse = await fetch(`https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${languageVersion}/LICENSE`);
if (!licenseResponse.ok) {
  throw new Error(`Failed to download language data license: ${licenseResponse.status}`);
}
writeFileSync(join(languageTarget, 'LICENSE'), Buffer.from(await licenseResponse.arrayBuffer()));
writeFileSync(join(target, 'VERSION'), `${packageJson.version}\n`);
writeFileSync(join(target, 'CORE_VERSION'), `${corePackageJson.version}\n`);
writeFileSync(join(target, 'LANG_DATA_VERSION'), `${languageVersion}\n`);
