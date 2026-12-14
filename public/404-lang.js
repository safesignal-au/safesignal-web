var path = location.pathname;
var chinese = path === '/zh-hant' || path.indexOf('/zh-hant/') === 0;
var englishBlock = document.getElementById('not-found-en');
var chineseBlock = document.getElementById('not-found-zh');
if (chinese && englishBlock && chineseBlock) {
  document.documentElement.lang = 'zh-Hant';
  document.title = '找不到這個頁面 · SafeSignal.au';
  englishBlock.hidden = true;
  chineseBlock.hidden = false;
}
