// フォルダから読み込んだ拡張機能を、フォルダの中身が新しくなったら自動で切り替える（background で読み込む）。
// 正本は extension-auto-update リポジトリの extension/self-update.js。各拡張機能には同じものを置く。
// 必要な権限: alarms, storage。使用中で待ってほしいときは globalThis.selfUpdateIsBusy に関数を入れる。
(() => {
  const ALARM = 'self-update';
  const PERIOD_MINUTES = 0.5; // Chrome が許す最短の30秒
  const ATTEMPT_KEY = 'selfUpdateAttempt';
  const SETTLE_MS = 3000;

  // ストアから入れた版は、ブラウザが更新する。
  if (chrome.runtime.getManifest().update_url) return;

  /** ディスク上の新しいバージョン。無ければ null。フォルダから読み込むと、常にディスク上の中身が返る。 */
  async function findNewVersion() {
    const res = await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' });
    const { version } = await res.json();
    return typeof version === 'string' && version !== chrome.runtime.getManifest().version ? version : null;
  }

  /** ポップアップか、画面に出ている設定画面などがあるか。切り替えると閉じてしまうため待つ。 */
  async function hasOpenScreen() {
    const contexts = await chrome.runtime.getContexts({ contextTypes: ['POPUP', 'TAB', 'SIDE_PANEL'] });
    for (const { contextType, tabId } of contexts) {
      if (contextType !== 'TAB') return true;
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (tab?.active) return true;
    }
    return false;
  }

  async function check() {
    const version = await findNewVersion();
    if (!version) return;
    // 切り替わらないときに繰り返さないよう、同じ版への自動切り替えは1回だけにする。
    if ((await chrome.storage.local.get(ATTEMPT_KEY))[ATTEMPT_KEY] === version) return;
    // 取り込みの途中かもしれないので、少し待って同じ版のままか確かめる。
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    if ((await findNewVersion()) !== version) return;
    if ((await hasOpenScreen()) || (await globalThis.selfUpdateIsBusy?.())) return;
    await chrome.storage.local.set({ [ATTEMPT_KEY]: version });
    chrome.runtime.reload();
  }

  let checking = false;
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== ALARM || checking) return;
    checking = true;
    check().catch(() => {}).finally(() => { checking = false; }); // 入れ替え中などの失敗は、次の回でやり直す
  });
  // 作り直すと待ち時間が最初に戻るので、無いときだけ作る。
  chrome.alarms.get(ALARM)
    .then((alarm) => alarm ?? chrome.alarms.create(ALARM, { periodInMinutes: PERIOD_MINUTES }))
    .catch(() => {});
})();
