/**
 * popup.js
 * アイコンクリック時に開くポップアップの制御スクリプト。
 * activeTab の content.js に選択テキストを問い合わせ、
 * 文字数を計算して表示する。
 */

'use strict';

// -------------------------------------------------------
// 文字数カウントのユーティリティ
// -------------------------------------------------------

/**
 * 文字が全角かどうかを判定する。
 * 対象: CJK漢字、ひらがな、カタカナ、全角英数字・記号、
 *       韓国語、その他の全角文字など。
 */
function isFullWidth(char) {
  const code = char.codePointAt(0);
  return (
    (code >= 0x1100 && code <= 0x115F) ||   // ハングル字母
    (code >= 0x2E80 && code <= 0x303F) ||   // CJK部首補助〜CJK記号と句読点
    (code >= 0x3040 && code <= 0x33FF) ||   // ひらがな〜CJK互換文字
    (code >= 0x3400 && code <= 0x4DBF) ||   // CJK統合漢字拡張A
    (code >= 0x4E00 && code <= 0x9FFF) ||   // CJK統合漢字
    (code >= 0xA000 && code <= 0xA4CF) ||   // 彝文字
    (code >= 0xA960 && code <= 0xA97F) ||   // ハングル字母拡張A
    (code >= 0xAC00 && code <= 0xD7FF) ||   // ハングル音節文字〜ハングル字母拡張B
    (code >= 0xF900 && code <= 0xFAFF) ||   // CJK互換漢字
    (code >= 0xFE10 && code <= 0xFE1F) ||   // 縦書き形
    (code >= 0xFE30 && code <= 0xFE6F) ||   // CJK互換形〜小字形
    (code >= 0xFF01 && code <= 0xFF60) ||   // 全角英数字・記号
    (code >= 0xFFE0 && code <= 0xFFE6) ||   // 全角記号
    (code >= 0x1B000 && code <= 0x1B0FF) || // 変体仮名
    (code >= 0x1F004 && code <= 0x1F0CF) || // 麻雀牌・トランプ
    (code >= 0x1F200 && code <= 0x1F2FF) || // 囲み文字補助
    (code >= 0x20000 && code <= 0x2A6DF) || // CJK統合漢字拡張B
    (code >= 0x2A700 && code <= 0x2CEAF) || // CJK統合漢字拡張C〜E
    (code >= 0x2CEB0 && code <= 0x2EBEF) || // CJK統合漢字拡張F
    (code >= 0x2F800 && code <= 0x2FA1F) || // CJK互換漢字補助
    (code >= 0x30000 && code <= 0x3134F)    // CJK統合漢字拡張G
  );
}

/**
 * 空白文字（半角スペース・全角スペース・タブ・改行など）かどうかを判定する。
 */
function isWhitespace(char) {
  // \s に加え、全角スペース (U+3000) も対象とする
  return /\s/.test(char) || char === '\u3000';
}

/**
 * 各種カウントをまとめて返す。
 * @param {string} text
 * @returns {{ rawAll, rawPure, hankakuAll, hankakuPure, zenkakuAll, zenkakuPure }}
 */
function countAll(text) {
  let rawAll = 0, rawPure = 0;
  let hankakuAll = 0, hankakuPure = 0;
  let zenkakuAll = 0, zenkakuPure = 0;

  for (const char of text) {
    const fw = isFullWidth(char);
    const ws = isWhitespace(char);
    const han = fw ? 2 : 1;
    const zen = fw ? 1 : 0.5;

    // 含む（全文字対象）
    rawAll++;
    hankakuAll += han;
    zenkakuAll += zen;

    // 除く（空白を除外）
    if (!ws) {
      rawPure++;
      hankakuPure += han;
      zenkakuPure += zen;
    }
  }

  return { rawAll, rawPure, hankakuAll, hankakuPure, zenkakuAll, zenkakuPure };
}

/** 全角換算の表示用フォーマット (0.5刻みを "X.5" で表示) */
function formatZenkaku(val) {
  if (val % 1 === 0.5) {
    return val.toLocaleString('ja-JP', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return val.toLocaleString('ja-JP');
}

// -------------------------------------------------------
// UI 制御
// -------------------------------------------------------

const elResult  = document.getElementById('result');
const elEmpty   = document.getElementById('empty');
const elError   = document.getElementById('error');
const elErrorTx = document.getElementById('error-text');

function showResult(text) {
  const { rawAll, rawPure, hankakuAll, hankakuPure, zenkakuAll, zenkakuPure } = countAll(text);

  // スペース・改行を含む
  document.getElementById('raw-count-all').textContent     = rawAll.toLocaleString('ja-JP');
  document.getElementById('hankaku-count-all').textContent = hankakuAll.toLocaleString('ja-JP');
  document.getElementById('zenkaku-count-all').textContent = formatZenkaku(zenkakuAll);

  // スペース・改行を除く
  document.getElementById('raw-count-pure').textContent     = rawPure.toLocaleString('ja-JP');
  document.getElementById('hankaku-count-pure').textContent = hankakuPure.toLocaleString('ja-JP');
  document.getElementById('zenkaku-count-pure').textContent = formatZenkaku(zenkakuPure);

  // 選択テキストのプレビュー (長い場合は省略)
  const MAX_PREVIEW = 80;
  const preview = text.length > MAX_PREVIEW
    ? text.slice(0, MAX_PREVIEW) + '…'
    : text;
  document.getElementById('preview-text').textContent = preview;

  elResult.classList.remove('hidden');
  elEmpty.classList.add('hidden');
  elError.classList.add('hidden');
}

function showEmpty() {
  elResult.classList.add('hidden');
  elEmpty.classList.remove('hidden');
  elError.classList.add('hidden');
}

function showError(msg) {
  elResult.classList.add('hidden');
  elEmpty.classList.add('hidden');
  elError.classList.remove('hidden');
  if (msg) elErrorTx.innerHTML = msg;
}

// -------------------------------------------------------
// メイン処理: activeTab の content.js に選択テキストを問い合わせる
// -------------------------------------------------------

async function main() {
  let tabs;
  try {
    tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (e) {
    showError('タブ情報の取得に失敗しました。');
    return;
  }

  const tab = tabs[0];
  if (!tab || !tab.id) {
    showEmpty();
    return;
  }

  // chrome:// などの特権ページには content_scripts が注入できない
  if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:')) {
    showError('このページでは動作しません。<br>通常のウェブページで<br>お試しください。');
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' });
    const text = response?.text ?? '';

    if (!text || text.trim().length === 0) {
      showEmpty();
    } else {
      showResult(text);
    }
  } catch (e) {
    // content.js が未注入の場合（拡張機能インストール直後など）は動的注入を試みる
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js'],
      });
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' });
      const text = response?.text ?? '';
      if (!text || text.trim().length === 0) {
        showEmpty();
      } else {
        showResult(text);
      }
    } catch (e2) {
      showError('テキストを取得できませんでした。<br>ページを再読み込みしてから<br>再度お試しください。');
    }
  }
}

document.addEventListener('DOMContentLoaded', main);
