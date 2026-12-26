/**
 * background.js (Service Worker)
 * 新しい版への自動切り替え（self-update.js）だけを行う。
 * content_scripts が <all_urls> に対して登録されているため、
 * popup.js から直接 activeTab の content.js へメッセージを送れる。
 */
importScripts('self-update.js');
