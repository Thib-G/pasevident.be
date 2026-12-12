import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../src/playback.js', import.meta.url), 'utf8');

function browser({
  values = new Map(),
  home = false,
  unavailable = false,
  weekday,
  weekdaySentence = false,
} = {}) {
  const events = {};
  const callbacks = new Map();
  const delays = [];
  const errors = [];
  const navigation = [];
  const fragments = [
    {
      textContent: weekdaySentence ? 'lundi' : 'fallback',
      dataset: {},
      hasAttribute(name) {
        return weekdaySentence && name === 'data-weekday-strike';
      },
      replaceChildren(...children) {
        this.children = children;
        this.textContent = children
          .map((child) => (typeof child === 'string' ? child : child.textContent))
          .join('');
      },
    },
  ];
  const icons = { play: {}, stop: {} };
  const button = {
    hidden: true,
    attrs: {},
    setAttribute(name, value) {
      this.attrs[name] = value;
    },
    querySelector(selector) {
      return icons[selector.includes('play') ? 'play' : 'stop'];
    },
    addEventListener(name, handler) {
      events[name] = handler;
    },
  };
  const error = { hidden: true };
  const document = {
    getElementById(id) {
      return {
        playback: home ? null : button,
        next: { href: 'https://pasevident.be/2-next.html' },
        quote: home ? null : { innerText: 'A sentence' },
        'playback-error': error,
      }[id];
    },
    querySelectorAll() {
      return fragments;
    },
    createElement(tagName) {
      return { tagName: tagName.toUpperCase(), textContent: '' };
    },
  };
  const storage = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
  let counter = 0;
  const context = {
    document,
    Intl: {
      DateTimeFormat: class {
        constructor(locale, options) {
          this.formatter = new Intl.DateTimeFormat(locale, options);
        }

        format(date) {
          return weekday ?? this.formatter.format(date);
        }
      },
    },
    Date,
    console: {
      error(...args) {
        errors.push(args);
      },
    },
    window: {
      addEventListener(name, handler) {
        events[name] = handler;
      },
      location: {
        assign(url) {
          navigation.push(url);
        },
      },
    },
    setTimeout(handler, delay) {
      counter += 1;
      callbacks.set(counter, handler);
      delays.push(delay);
      return counter;
    },
    clearTimeout(id) {
      callbacks.delete(id);
    },
  };
  Object.defineProperty(context, 'sessionStorage', {
    get() {
      if (unavailable) throw new Error('Storage blocked');
      return storage;
    },
  });
  vm.runInNewContext(source, context);
  return { events, callbacks, delays, errors, navigation, fragments, button, icons, error };
}

test('playback waits three seconds, survives loads and stops on click/home', () => {
  const values = new Map();
  const first = browser({ values });
  assert.equal(first.callbacks.size, 0);
  first.events.click();
  assert.equal(first.delays.at(-1), 3000);
  assert.equal(first.button.attrs['aria-pressed'], 'true');
  assert.equal(first.icons.stop.hidden, false);
  [...first.callbacks.values()][0]();
  assert.deepEqual(first.navigation, ['https://pasevident.be/2-next.html']);
  first.events.pagehide();
  assert.equal(first.callbacks.size, 0);
  const second = browser({ values });
  assert.equal(second.callbacks.size, 1);
  second.events.pageshow();
  assert.equal(second.callbacks.size, 1);
  second.events.click();
  assert.equal(second.callbacks.size, 0);
  assert.equal(second.button.attrs['aria-pressed'], 'false');
  second.events.click();
  browser({ values, home: true });
  second.events.pageshow();
  assert.equal(second.callbacks.size, 0);
});

test('weekdays update and blocked storage explicitly disables playback', () => {
  const page = browser({ unavailable: true });
  assert.equal(
    page.fragments[0].textContent,
    new Intl.DateTimeFormat('fr', { weekday: 'long' }).format(new Date()),
  );
  assert.equal(page.errors.length, 1);
  assert.equal(page.error.hidden, false);
  assert.equal(page.button.hidden, true);
  assert.equal(page.callbacks.size, 0);
});

test('Monday stays unchanged; other days strike Monday and show the current day', () => {
  const monday = browser({ weekday: 'lundi', weekdaySentence: true });
  assert.equal(monday.fragments[0].textContent, 'lundi');

  const tuesday = browser({ weekday: 'mardi', weekdaySentence: true });
  assert.equal(tuesday.fragments[0].textContent, 'lundi mardi');
  assert.equal(tuesday.fragments[0].children[0].tagName, 'S');
  tuesday.events.pageshow();
  assert.equal(tuesday.fragments[0].textContent, 'lundi mardi');
});
