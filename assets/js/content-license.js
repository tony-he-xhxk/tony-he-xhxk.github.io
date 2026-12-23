/* 内容许可与复制引用
 *
 * - 正文复制：复制较长摘录时给 text/plain 和 text/html 追加简短来源声明
 * - 引用按钮：复制一段可直接粘贴到转载页面的纯文本声明
 * - 代码、表单和许可面板本身不自动附加；第三方素材由许可面板明确排除
 * - 浏览器剪贴板只能辅助声明，无法阻止读者粘贴后手动删除
 * - 行内引文（.q，Markdown 链接 + {:.q data-n="n"} 标注）不计入自动附加字数；
 *   上标序号由本脚本按 data-n 渲染，复制时排除
 * - 「参考/参考文献」标题后的有序列表自动注入 id="ref-n" 锚点，供引文跳转
 */
(function () {
  var notice = document.querySelector('[data-content-license]');
  if (!notice) return;

  var license = {
    name: notice.dataset.licenseName || 'CC BY-NC 4.0',
    link: notice.dataset.licenseLink || 'https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans',
    author: notice.dataset.licenseAuthor || document.title,
    title: notice.dataset.licenseTitle || document.title,
    url: notice.dataset.licenseUrl || window.location.href.split('#')[0],
    minimumCopyLength: Number(notice.dataset.licenseMinimumCopyLength) || 80
  };

  function citationText() {
    return '来源：© ' + license.author + '《' + license.title + '》，原文：' + license.url +
      '，许可：' + license.name + '（' + license.link + '）。' +
      '仅限非商业用途；如作改编或节选，请注明修改。第三方素材与代码不适用本许可。';
  }

  function compactCitationText() {
    return '—— © ' + license.author + '《' + license.title + '》 · 原文：' + license.url +
      ' · ' + license.name + '：' + license.link +
      ' · 非商业使用，修改请注明，第三方内容除外。';
  }

  function normalizedLength(text) {
    return Array.from(text.replace(/\s/g, '')).length;
  }

  /* 行内引文与展示增强 -------------------------------------------------- */

  var QUOTE_SELECTOR = '.q';
  var EXCLUDE_ANCESTOR_SELECTOR =
    '[data-license-exclude], script, style, input, textarea, select, button, ' +
    '[contenteditable="true"], .q-n';

  /* 统计选区内「原创」字数：跳过引文（.q）子树与既有排除项。
   * 用原选区文本节点回查原文档祖先，天然覆盖「只选中引文半句」的跨边界情况。 */
  function originalTextLength(range) {
    var total = 0;
    var root = range.commonAncestorContainer;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    function countNode(node) {
      if (!node || !range.intersectsNode(node)) return;
      var el = node.parentElement;
      if (!el) return;
      if (el.closest(QUOTE_SELECTOR)) return;
      if (el.closest(EXCLUDE_ANCESTOR_SELECTOR)) return;
      var text = node.nodeValue || '';
      /* 与选区求交，避免把节点未选中的部分计入 */
      var start = (node === range.startContainer) ? range.startOffset : 0;
      var end = (node === range.endContainer) ? range.endOffset : text.length;
      if (end > start) total += normalizedLength(text.slice(start, end));
    }
    /* root 本身是文本节点时（选区落在同一文本节点内），TreeWalker 不会返回 root，先补查 */
    if (root.nodeType === 3) countNode(root);
    var node;
    while ((node = walker.nextNode())) countNode(node);
    return total;
  }

  /* 参考列表锚点：找「参考/参考文献」标题后的第一个有序列表，注入 id="ref-n" */
  function injectReferenceAnchors() {
    document.querySelectorAll('[data-licensed-copy]').forEach(function (scope) {
      scope.querySelectorAll('h1, h2, h3, h4').forEach(function (heading) {
        if (!/^\s*参考(文献)?\s*$/.test(heading.textContent)) return;
        var el = heading.nextElementSibling;
        while (el && !/^OL$/.test(el.tagName)) {
          if (/^H[1-4]$/.test(el.tagName)) return;
          el = el.nextElementSibling;
        }
        if (!el) return;
        Array.prototype.forEach.call(el.children, function (li, i) {
          if (li.tagName === 'LI' && !li.id) li.id = 'ref-' + (i + 1);
        });
      });
    });
  }

  /* 上标序号：按 data-n 生成 <sup class="q-n">，悬停显示来源；复制时排除 */
  function renderQuoteSuperscripts() {
    document.querySelectorAll('[data-licensed-copy] ' + QUOTE_SELECTOR).forEach(function (quote) {
      var n = quote.getAttribute('data-n');
      if (!n || quote.querySelector('.q-n')) return;
      var sup = document.createElement('sup');
      sup.className = 'q-n';
      sup.textContent = n;
      var source = quote.getAttribute('data-source') || quote.getAttribute('title') || '';
      var href = quote.getAttribute('href') || '';
      if (!source && href && href.charAt(0) !== '#') source = href;
      if (source) {
        sup.title = '引文 ' + n + '：' + source;
      } else if (/^#ref-\d+$/.test(href)) {
        sup.title = '引文 ' + n + '（见文末参考第 ' + href.slice(5) + ' 条）';
      } else {
        sup.title = '引文 ' + n;
      }
      quote.appendChild(sup);
    });
  }

  injectReferenceAnchors();
  renderQuoteSuperscripts();

  function closestElement(node) {
    if (!node) return null;
    return node.nodeType === 1 ? node : node.parentElement;
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      var copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        copied = false;
      }
      field.remove();
      if (copied) resolve();
      else reject(new Error('copy failed'));
    });
  }

  function copyWithFallback(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  function setCopyStatus(status, message) {
    status.textContent = message;
    window.clearTimeout(setCopyStatus.timer);
    setCopyStatus.timer = window.setTimeout(function () {
      status.textContent = '';
    }, 3200);
  }

  document.querySelectorAll('[data-copy-license]').forEach(function (button) {
    var status = button.parentElement.querySelector('.content-license-status');
    button.addEventListener('click', function () {
      copyWithFallback(citationText()).then(function () {
        setCopyStatus(status, '已复制');
      }).catch(function () {
        setCopyStatus(status, '复制失败，请手动选择上方声明');
      });
    });
  });

  function appendLicenseHtml(wrapper) {
    wrapper.querySelectorAll('script, style').forEach(function (node) {
      node.remove();
    });

    var block = document.createElement('p');
    block.setAttribute(
      'style',
      'margin-top:16px;padding-top:12px;border-top:1px solid #cccccc;' +
      'color:#666666;font-size:0.9em;line-height:1.7;'
    );

    var strong = document.createElement('strong');
    strong.textContent = '—— ';
    block.appendChild(strong);
    block.appendChild(document.createTextNode(
      '© ' + license.author + '《' + license.title + '》 · 原文：'
    ));

    var sourceLink = document.createElement('a');
    sourceLink.href = license.url;
    sourceLink.textContent = license.url;
    block.appendChild(sourceLink);
    block.appendChild(document.createTextNode(' · ' + license.name + '：'));

    var licenseLink = document.createElement('a');
    licenseLink.href = license.link;
    licenseLink.rel = 'license';
    licenseLink.textContent = license.link;
    block.appendChild(licenseLink);
    block.appendChild(document.createTextNode(
      ' · 非商业使用，修改请注明，第三方内容除外。'
    ));

    wrapper.appendChild(block);
    return wrapper.innerHTML;
  }

  document.addEventListener('copy', function (event) {
    if (!event.clipboardData) return;

    var selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

    var range = selection.getRangeAt(0);
    var startEl = closestElement(selection.anchorNode);
    var endEl = closestElement(selection.focusNode);
    var copySources = document.querySelectorAll('[data-licensed-copy]');
    var selectedSource = null;
    for (var i = 0; i < copySources.length; i += 1) {
      if (range.intersectsNode(copySources[i])) {
        selectedSource = copySources[i];
        break;
      }
    }
    if (!selectedSource) return;

    var excludedControlSelector =
      '[data-license-exclude], script, style, input, textarea, select, button, ' +
      '[contenteditable="true"]';
    if ((startEl && startEl.closest(excludedControlSelector)) ||
        (endEl && endEl.closest(excludedControlSelector))) {
      return;
    }

    /* 单独复制链接时保持原生行为 */
    var startLink = startEl && startEl.closest('a');
    if (startLink && endEl && startLink === endEl.closest('a')) return;

    /* 代码可以随正文一起被复制，但单独复制代码块时不附加内容许可 */
    if (startEl && endEl && startEl.closest('pre, code') && endEl.closest('pre, code')) {
      return;
    }

    /* 引文上标是展示增强，任何情况下都不进剪贴板 */
    var plainProbe = document.createElement('div');
    plainProbe.appendChild(range.cloneContents());
    plainProbe.querySelectorAll('.q-n, .code-lang-bar').forEach(function (node) { node.remove(); });
    var selectedText = plainProbe.textContent || '';

    if (!selectedText.trim() || selectedText.indexOf(license.link) !== -1) return;

    /* 只数原创字数：引文（.q）与排除项不计入；不足阈值完全不碰剪贴板 */
    if (originalTextLength(range) < license.minimumCopyLength) return;

    var plainText = selectedText.replace(/\s+$/, '') + '\n\n' + compactCitationText();
    var fragment = range.cloneContents();
    var wrapper = document.createElement('div');
    wrapper.appendChild(fragment);
    wrapper.querySelectorAll('.q-n, .code-lang-bar').forEach(function (node) { node.remove(); });
    var richText = appendLicenseHtml(wrapper);

    event.clipboardData.setData('text/plain', plainText);
    event.clipboardData.setData('text/html', richText);
    event.preventDefault();
  });
})();
