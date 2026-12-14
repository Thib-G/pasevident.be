import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { parse } from 'parse5';
import sentences from '../src/assets/sentences/index.js';
import { build, root } from '../scripts/build.js';
import { createSiteServer } from '../scripts/serve.js';
import {
  plainText,
  prepareSentences,
  renderPage,
  renderLegacyRedirect,
  slugify,
} from '../scripts/site.js';

function elements(node, name) {
  return [
    ...(node.tagName === name ? [node] : []),
    ...(node.childNodes || []).flatMap((child) => elements(child, name)),
  ];
}

function attribute(node, name) {
  return node.attrs.find((item) => item.name === name)?.value;
}

test('slugs decode HTML and accents; stored slugs survive wording changes', () => {
  assert.equal(slugify('C’est pas évident.'), 'c-est-pas-evident');
  assert.equal(slugify('Été<br>Ça va&#8239;? &amp; oui!'), 'ete-ca-va-oui');
  assert.equal(plainText('<small>Une &mdash; phrase</small>'), 'Une — phrase');
  const [page] = prepareSentences([{ id: 1, slug: 'original', html: 'New wording' }]);
  assert.equal(page.path, '/1-original.html');
});

test('invalid data fails with a useful sentence error', () => {
  const valid = { id: 1, slug: 'valid', html: 'Content' };
  assert.throws(() => prepareSentences([]), /nonempty/);
  assert.throws(() => prepareSentences([valid, valid]), /duplicate.*1/);
  assert.throws(() => prepareSentences([{ ...valid, id: -1 }]), /ID/);
  assert.throws(() => prepareSentences([{ ...valid, slug: '../file' }]), /stored.*slug/);
  assert.throws(() => prepareSentences([{ ...valid, html: '<br>' }]), /readable/);
  assert.throws(() => prepareSentences([null]), /object/);
  assert.throws(
    () => prepareSentences([{ ...valid, html: '<span data-weekday="invalid">Day</span>' }]),
    /data-weekday/,
  );
});

test('generated pages contain content, canonical metadata and valid navigation without Vue', async () => {
  const pages = await build();
  const output = join(root, 'dist');
  const files = await readdir(output);
  assert.equal(files.filter((name) => /^\d+-.*\.html$/.test(name)).length, sentences.length);
  const homepage = parse(await readFile(join(output, 'index.html'), 'utf8'));
  const homeLinks = elements(homepage, 'a').map((node) => attribute(node, 'href'));
  await Promise.all(
    pages.map(async (page, index) => {
      assert.ok(homeLinks.includes(page.path));
      const html = await readFile(join(output, page.path), 'utf8');
      const document = parse(html);
      assert.ok(plainText(html).includes(page.text));
      assert.equal(
        attribute(
          elements(document, 'link').find((node) => attribute(node, 'rel') === 'canonical'),
          'href',
        ),
        `https://pasevident.be${page.path}`,
      );
      const links = elements(document, 'a').map((node) => attribute(node, 'href'));
      assert.ok(links.includes('/'));
      assert.ok(links.includes(pages[(index + pages.length - 1) % pages.length].path));
      assert.ok(links.includes(pages[(index + 1) % pages.length].path));
      assert.ok(!html.includes('type="module"'));
      assert.ok(!html.includes('{{'));
      const meta = (property) =>
        attribute(
          elements(document, 'meta').find((node) => attribute(node, 'property') === property),
          'content',
        );
      assert.equal(meta('og:image'), `https://pasevident.be${page.image}`);
      assert.equal(meta('og:image:alt'), page.text);
      const png = await readFile(join(output, page.image));
      assert.equal(png.readUInt32BE(16), 1200);
      assert.equal(png.readUInt32BE(20), 630);
      const button = elements(document, 'button')[0];
      assert.ok(button.attrs.some((item) => item.name === 'hidden'));
    }),
  );
  await Promise.all(
    ['favicon.ico', 'img/favicon-large.png', 'google9e699be3ba75ebfe.html'].map(async (file) => {
      const [built, original] = await Promise.all([
        readFile(join(output, file)),
        readFile(join(root, 'public', file)),
      ]);
      assert.deepEqual(built, original);
    }),
  );
  assert.ok(!files.includes('sentences'));
});

test('metadata is escaped and weekday pages have stable fallback paths', async () => {
  const template = await readFile(join(root, 'index.html'), 'utf8');
  const pages = prepareSentences([{ id: 1, slug: 'fixed', html: 'A &amp; B &quot;quote&quot;' }]);
  assert.ok(renderPage(template, pages, 0).includes('content="A &amp; B &quot;quote&quot;"'));
  [3, 48].forEach((id) => {
    const sentence = prepareSentences(sentences).find((item) => item.id === id);
    const html = renderPage(template, [sentence], 0);
    assert.ok(html.includes('data-weekday'));
    if (id === 3) {
      assert.ok(html.includes('data-weekday-strike>lundi'));
    } else {
      assert.ok(html.includes('jour comme les autres'));
    }
    assert.ok(!sentence.path.includes('vendredi'));
  });
});

test('homepage embeds a legacy ID redirect map; sentence pages do not', async () => {
  const pages = prepareSentences(sentences);
  const template = await readFile(join(root, 'index.html'), 'utf8');
  const script = renderLegacyRedirect(pages);
  pages.forEach((page) => {
    assert.ok(script.includes(`"${page.id}":"${page.path}"`));
  });
  assert.ok(renderPage(template, pages).includes(script));
  assert.ok(!renderPage(template, pages, 0).includes('location.replace'));

  const redirect = (pathname, search = '', hash = '') => {
    let destination;
    runInNewContext(script.slice('<script>'.length, -'</script>'.length), {
      location: { pathname, search, hash, replace: (value) => { destination = value; } },
    });
    return destination;
  };
  assert.equal(redirect('/99999', '?source=legacy', '#top'), '/?source=legacy#top');
  assert.equal(redirect('/'), undefined);
  assert.equal(redirect('/1'), pages.find((page) => page.id === 1).path);
});

test('preview serves the homepage for numeric URLs, canonical pages, and real 404s', async (context) => {
  const pages = prepareSentences(sentences);
  const server = createSiteServer(join(root, 'dist'));
  await new Promise((done) => {
    server.listen(0, '127.0.0.1', done);
  });
  context.after(
    () =>
      new Promise((done) => {
        server.close(done);
      }),
  );
  const address = `http://127.0.0.1:${server.address().port}`;
  const home = await (await fetch(`${address}/`)).text();
  await Promise.all(
    ['/1', '/1/', '/99999'].map(async (path) => {
      assert.equal(await (await fetch(`${address}${path}`)).text(), home);
    }),
  );
  assert.equal((await fetch(`${address}${pages[0].path}`)).status, 200);
  assert.equal((await fetch(`${address}/missing.html`)).status, 404);
  assert.equal((await fetch(`${address}/.htaccess`)).status, 404);
  assert.equal((await fetch(`${address}/assets/style/app.css`, { method: 'HEAD' })).status, 200);
});
