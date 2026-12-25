/*
 * Patches a live element to match new markup instead of replacing it, so what's on screen moves rather than
 * jumps: a switch or strip keeps its buttons (their aria-pressed changes on the same elements), a field being typed in
 * keeps its caret, the faces keep their canvases ([data-keep] children are left alone). Children are matched in
 * order, or by data-key where given.
 */
(function (root) {
  function morph(el, html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    children(el, tpl.content);
  }

  function children(a, b) {
    const an = Array.from(a.childNodes), bn = Array.from(b.childNodes);
    for (let i = 0; i < bn.length; i++) {
      const x = an[i], y = bn[i];
      if (!x) a.appendChild(y);
      else node(x, y, a);
    }
    for (let i = bn.length; i < an.length; i++) a.removeChild(an[i]);
  }

  function same(x, y) {
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) return false;
    return x.nodeType !== 1 || (x.getAttribute('data-key') || '') === (y.getAttribute('data-key') || '');
  }

  function node(x, y, parent) {
    if (!same(x, y)) { parent.replaceChild(y, x); return; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    if (x.nodeType !== 1) return;
    for (const { name } of Array.from(x.attributes)) if (!y.hasAttribute(name)) x.removeAttribute(name);
    for (const { name, value } of Array.from(y.attributes)) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
    if (x.nodeName === 'INPUT' || x.nodeName === 'TEXTAREA') {
      const v = y.getAttribute('value') || '';
      if (document.activeElement !== x && x.value !== v) x.value = v;
      return;
    }
    if (x.hasAttribute('data-keep')) return;
    children(x, y);
  }

  root.morph = morph;
})(typeof window !== 'undefined' ? window : globalThis);
