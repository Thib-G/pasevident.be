import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { plainText } from './site.js';

export const width = 1200;
export const height = 630;

const fontPath = join(
  resolve(dirname(fileURLToPath(import.meta.url)), '..'),
  'src/assets/fonts/special-elite-v8-latin-regular.ttf',
);
let fontData;

const h = (type, style, children) => ({ type, props: { style, children } });

function layout(html) {
  const lines = html.split(/<br\s*\/?>/iu).map(plainText);
  const length = Math.max(...lines.map((line) => line.length));
  const fontSize = [76, 64, 52][(length > 24) + (length > 40)];
  return h(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      width,
      height,
      padding: '0 110px',
      boxSizing: 'border-box',
      background: '#fffdf5',
      color: '#3f3f5a',
      fontFamily: 'Special Elite',
      position: 'relative',
    },
    [
      h('div', { position: 'absolute', left: 50, top: 10, fontSize: 300, color: '#f1efe6' }, '“'),
      h(
        'div',
        { display: 'flex', flexDirection: 'column', width: 980, fontSize, lineHeight: 1.4 },
        lines.map((line) => h('div', { width: 980 }, line)),
      ),
      h(
        'div',
        { position: 'absolute', right: 60, bottom: 40, fontSize: 30, color: '#9a98a8' },
        'pasevident.be',
      ),
    ],
  );
}

export async function renderOgImage(sentence) {
  fontData ??= await readFile(fontPath);
  const svg = await satori(layout(sentence.html), {
    width,
    height,
    fonts: [{ name: 'Special Elite', data: fontData, weight: 400, style: 'normal' }],
  });
  return new Resvg(svg, {
    font: { loadSystemFonts: false },
    fitTo: { mode: 'width', value: width },
  })
    .render()
    .asPng();
}
