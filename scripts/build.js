import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sentences from '../src/assets/sentences/index.js';
import { renderOgImage } from './og.js';
import { prepareSentences, renderPage } from './site.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function build() {
  const pages = prepareSentences(sentences);
  const template = await readFile(join(root, 'index.html'), 'utf8');
  const documents = [
    ['index.html', renderPage(template, pages)],
    ...pages.map((sentence, index) => [sentence.path.slice(1), renderPage(template, pages, index)]),
  ];
  const staging = join(root, 'dist-staging');
  const output = join(root, 'dist');
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging);
  await cp(join(root, 'public'), staging, {
    recursive: true,
    filter: (path) => !path.endsWith('.DS_Store'),
  });
  await cp(join(root, 'src/assets'), join(staging, 'assets'), {
    recursive: true,
    filter: (path) => !path.endsWith('.DS_Store') && path !== join(root, 'src/assets/sentences'),
  });
  await cp(join(root, 'src/playback.js'), join(staging, 'assets/playback.js'));
  await cp(join(root, 'LICENSE-OCTICONS'), join(staging, 'LICENSE-OCTICONS'));
  await mkdir(join(staging, 'img/og'), { recursive: true });
  // Sequential: parallel renders of all sentences were slow and flaky.
  await pages.reduce(
    (previous, sentence) =>
      previous
        .then(() => renderOgImage(sentence))
        .then((png) => writeFile(join(staging, sentence.image.slice(1)), png)),
    Promise.resolve(),
  );
  await Promise.all(documents.map(([name, html]) => writeFile(join(staging, name), html)));
  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
  return pages;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pages = await build();
  process.stdout.write(`Built homepage and ${pages.length} sentence pages in dist/.\n`);
}
