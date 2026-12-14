import { parseFragment } from 'parse5';

export const origin = 'https://pasevident.be';

export function plainText(html) {
  function text(node) {
    if (node.nodeName === '#text') return node.value;
    if (node.nodeName === 'br') return ' ';
    return (node.childNodes || []).map(text).join('');
  }
  return text(parseFragment(html)).replace(/\s+/gu, ' ').trim();
}

export function slugify(html) {
  return plainText(html)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function escapeHtml(value) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );
}

export function prepareSentences(sentences) {
  if (!Array.isArray(sentences) || !sentences.length) {
    throw new Error('Sentence data must be a nonempty array.');
  }
  const ids = new Set();
  return sentences.map((sentence) => {
    if (!sentence || typeof sentence !== 'object') {
      throw new Error('Each sentence must be an object.');
    }
    const { id, slug, html } = sentence;
    if (!Number.isSafeInteger(id) || id < 1 || ids.has(id)) {
      throw new Error(`Invalid or duplicate sentence ID: ${id}`);
    }
    if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`Sentence ${id}: provide a stored lowercase slug.`);
    }
    if (typeof html !== 'string' || !plainText(html)) {
      throw new Error(`Sentence ${id}: HTML must contain readable text.`);
    }
    function validateWeekdays(node) {
      const marker = node.attrs?.find((attr) => attr.name === 'data-weekday');
      if (marker && (node.tagName !== 'span' || marker.value || !node.childNodes?.length)) {
        throw new Error(
          `Sentence ${id}: use a data-weekday span with fallback text and no attribute value.`,
        );
      }
      (node.childNodes || []).forEach(validateWeekdays);
    }
    validateWeekdays(parseFragment(html));
    ids.add(id);
    return {
      ...sentence,
      path: `/${id}-${slug}.html`,
      image: `/img/og/${id}-${slug}.png`,
      text: plainText(html),
    };
  });
}

const icons = {
  play: ['M4 2l10 6-10 6z'],
  stop: ['M3 3h10v10H3z'],
  'step-forward': ['M3 2l8 6-8 6z', 'M12 2h2v12h-2z'],
  'step-backward': ['M13 2l-8 6 8 6z', 'M2 2h2v12H2z'],
  github: [
    'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z',
  ],
};

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" aria-hidden="true">${icons[name].map((path) => `<path d="${path}"/>`).join('')}</svg>`;
}

export function renderLegacyRedirect(sentences) {
  const map = Object.fromEntries(sentences.map(({ id, path }) => [id, path]));
  return `<script>(function(){var m=/^\\/(\\d+)\\/?$/.exec(location.pathname),p=m&&${JSON.stringify(map)}[m[1]];if(m)location.replace((p||'/')+location.search+location.hash)})()</script>`;
}

export function renderPage(template, sentences, index = null) {
  const sentence = index === null ? null : sentences[index];
  const title = sentence ? `Pas évident.be - ${sentence.text}` : 'Pas évident.be - Accueil';
  const url = `${origin}${sentence ? sentence.path : '/'}`;
  const description = sentence
    ? sentence.text
    : 'Pasevident.be - Recueil de phrases démotivationnelles';
  let content;
  if (sentence) {
    const previous = sentences[(index + sentences.length - 1) % sentences.length];
    const next = sentences[(index + 1) % sentences.length];
    content = `<blockquote id="quote">${sentence.html}</blockquote>
      <div class="player">
        <a class="sep" href="${previous.path}" aria-label="Phrase précédente">${icon('step-backward')}</a>
        <button class="sep" id="playback" type="button" hidden aria-label="Lire les phrases" aria-pressed="false">
          <span data-icon="play">${icon('play')}</span><span data-icon="stop" hidden>${icon('stop')}</span>
        </button>
        <a class="sep" id="next" href="${next.path}" aria-label="Phrase suivante">${icon('step-forward')}</a>
      </div>
      <p id="playback-error" role="status" hidden></p>`;
  } else {
    content = sentences
      .map((item) => `<a href="${item.path}"><blockquote>${item.html}</blockquote></a>`)
      .join('\n');
    content += `<footer><p>&copy;&nbsp;Thibaut Goelff et tous les gens qui m’ont suggéré des phrases.<br>
      <a href="https://github.com/Thib-G/pasevident.be">${icon('github')}&nbsp;Source</a></p></footer>`;
  }
  const replacements = {
    TITLE: escapeHtml(title),
    URL: escapeHtml(url),
    DESCRIPTION: escapeHtml(description),
    IMAGE: escapeHtml(`${origin}${sentence ? sentence.image : '/img/pasevident.png'}`),
    IMAGE_ALT: escapeHtml(sentence ? sentence.text : 'On a toujours fait comme ça'),
    CONTENT: content,
    LEGACY_REDIRECT: sentence ? '' : renderLegacyRedirect(sentences),
    HOME_CURRENT: sentence ? '' : ' aria-current="page"',
  };
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => {
    if (!(key in replacements)) throw new Error(`Unknown template field: ${key}`);
    return replacements[key];
  });
}
