/* 代码块语言标签：把 kramdown/rouge 生成的 language-xxx class 画成可见的小标签。
 *
 * 机制：遍历正文里的块级 <pre><code>，从 code（或外层 rouge 容器）的
 *       language-xxx class 提取语言名，在代码块左上角插入一条顶栏。
 *       标签带 data-license-exclude 且 user-select:none，复制时不会混入正文。
 * 范围：.post-content（帖子/专栏正文）与 .page（about 等页面）；行内代码不受影响。
 * 无语言标签的裸代码块不处理。
 */
(function () {
  'use strict';

  function langOf(codeEl) {
    var candidates = [codeEl, codeEl.closest('.highlighter-rouge')];
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!el) continue;
      var m = (el.className || '').match(/language-([\w-]+)/);
      if (m) return m[1];
    }
    return null;
  }

  function decorate() {
    var codes = document.querySelectorAll('.post-content pre > code, .page pre > code');
    codes.forEach(function (code) {
      var lang = langOf(code);
      if (!lang) return;
      var pre = code.parentElement;
      if (pre.querySelector(':scope > .code-lang-bar')) return;

      var bar = document.createElement('div');
      bar.className = 'code-lang-bar';
      bar.setAttribute('data-license-exclude', '');
      bar.setAttribute('aria-hidden', 'true');
      bar.textContent = lang;

      /* 顶栏放进 pre 内部顶端：pre 自带圆角与边框，顶栏用负 margin 贴合边缘 */
      pre.insertBefore(bar, pre.firstChild);
      pre.classList.add('has-lang-bar');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', decorate);
  } else {
    decorate();
  }
})();
