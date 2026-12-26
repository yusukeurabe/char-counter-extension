import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('popup.html');
const content = read('content.js');
const popup = read('popup.js');

// 文字列が実際の content.js から popup.js に渡る経路を模擬する。
async function openPopup(text, { url = 'https://example.invalid/', loaded = true } = {}) {
  const elements = {};
  for (const [tag, id] of html.matchAll(/<\w+\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const classes = tag.match(/\bclass="([^"]*)"/)?.[1] ?? '';
    const names = new Set(classes.split(/\s+/));
    elements[id] = {
      classList: { add: name => names.add(name), remove: name => names.delete(name) },
      get visible() { return !names.has('hidden'); },
    };
  }
  const events = [];
  let start, receive;
  function loadContent() {
    runInNewContext(content, {
      window: { getSelection: () => text === null ? null : { toString: () => text } },
      chrome: { runtime: { onMessage: { addListener(fn) { receive = fn; } } } },
    });
  }
  if (loaded) loadContent();
  runInNewContext(popup, {
    document: {
      getElementById: id => elements[id],
      addEventListener(type, fn) { if (type === 'DOMContentLoaded') start = fn; },
    },
    chrome: {
      tabs: {
        query: async () => [{ id: 7, url }],
        async sendMessage(id, message) {
          events.push([id, message.type]);
          if (!receive) throw new Error('No listener');
          let reply;
          receive(message, {}, response => { reply = response; });
          return reply;
        },
      },
      scripting: {
        async executeScript({ target, files }) {
          events.push([target.tabId, ...files]);
          loadContent();
        },
      },
    },
  });
  await start();
  const visible = ['result', 'empty', 'error'].filter(id => elements[id].visible);
  const counts = suffix => ['raw', 'hankaku', 'zenkaku'].map(
    unit => elements[unit + '-count-' + suffix].textContent,
  );
  return { visible, counts, events, preview: elements['preview-text'].textContent };
}

test('マニフェストの参照先が揃い、ポップアップが本体を読み込む', () => {
  const manifest = JSON.parse(read('manifest.json'));
  const files = [
    manifest.background.service_worker, manifest.action.default_popup,
    ...manifest.content_scripts.flatMap(script => script.js),
    ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
  ];
  for (const file of new Set(files)) {
    assert.match(file, /^(background\.js|content\.js|popup\.html|icons\/icon\d+\.png)$/);
    assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }
  assert.match(html, /<script\s+src="popup\.js"/);
});

test('空白・全角スペース・改行を含む場合と除く場合の6つの表示', async () => {
  const text = 'Aあ \u3000\n';
  const state = await openPopup(text);
  assert.deepEqual(state.visible, ['result']);
  assert.deepEqual(state.counts('all'), ['5', '7', '3.5']);
  assert.deepEqual(state.counts('pure'), ['2', '3', '1.5']);
  assert.equal(state.preview, text);
  assert.deepEqual(state.events, [[7, 'GET_SELECTION']]);
});

test('補助漢字と半角カタカナをそれぞれ1文字として数える', async () => {
  const state = await openPopup('𠮷ｱ');
  assert.deepEqual(state.counts('all'), ['2', '3', '1.5']);
});

test('未選択または空白のみなら案内だけを表示する', async () => {
  for (const text of [null, '', ' \t\n\u3000']) {
    assert.deepEqual((await openPopup(text)).visible, ['empty']);
  }
});

test('未読込時は同じタブに content.js を読み込んで1回だけ再試行する', async () => {
  const state = await openPopup('確認', { loaded: false });
  assert.deepEqual(state.events, [[7, 'GET_SELECTION'], [7, 'content.js'], [7, 'GET_SELECTION']]);
  assert.deepEqual(state.visible, ['result']);
  assert.equal(state.preview, '確認');
});

test('制限ページでは文字列の問い合わせもスクリプトの読み込みもしない', async () => {
  for (const url of ['chrome://settings', 'edge://settings', 'about:blank', '']) {
    const state = await openPopup('例', { url, loaded: false });
    assert.deepEqual(state.visible, ['error']);
    assert.deepEqual(state.events, []);
  }
});
