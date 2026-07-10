/**
 * content.js
 * ページに常駐し、popup.js からのメッセージを受け取って
 * 現在の選択テキストを返す。
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_SELECTION') {
    const selection = window.getSelection();
    const text = selection ? selection.toString() : '';
    sendResponse({ text });
  }
  // sendResponse を非同期で呼ぶ場合は true を返す必要があるが、
  // ここでは同期的に返すため不要。念のため true を返しておく。
  return true;
});
