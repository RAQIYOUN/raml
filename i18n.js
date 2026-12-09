/* ===== موتور چندزبانه‌ی نیت‌رمل =====
   روش کار: متن فارسی هر عنصر را با معادل زبان انتخاب‌شده جابه‌جا می‌کند،
   بدون آنکه به منطق محاسبه‌ی رمل دست بزند. زبان‌ها در پوشه‌ی lang/<code>.js
   به‌صورت دیکشنری «متن فارسی ⟶ ترجمه» ثبت می‌شوند.
   فارسی زبان پایه است و فایل ندارد. */
(function () {
    'use strict';
    var META = {
        fa: { label: 'فارسی', dir: 'rtl' },
        ar: { label: 'العربية', dir: 'rtl' },
        en: { label: 'English', dir: 'ltr' },
        tr: { label: 'Türkçe', dir: 'ltr' },
        az: { label: 'Azərbaycan', dir: 'ltr' },
        ur: { label: 'اردو', dir: 'rtl' }
    };
    var ORDER = ['fa', 'ar', 'en', 'tr', 'az', 'ur'];
    var ATTRS = ['aria-label', 'placeholder', 'title'];
    var DICT = {};                 // lang -> { متن فارسی: ترجمه }
    var loaded = { fa: true };
    var LANG = 'fa';
    try { LANG = localStorage.getItem('niyat-lang') || 'fa'; } catch (e) {}
    if (!META[LANG]) LANG = 'fa';

    function dget(fa) {
        var d = DICT[LANG]; if (!d) return null;
        var v = d[fa]; return v == null ? null : v;
    }

    // ---- API سراسری ----
    window.registerI18n = function (lang, obj) {
        DICT[lang] = DICT[lang] || {};
        for (var k in obj) if (obj.hasOwnProperty(k)) DICT[lang][k] = obj[k];
        loaded[lang] = true;
        if (lang === LANG) retranslate();
        document.dispatchEvent(new CustomEvent('i18n:loaded', { detail: { lang: lang } }));
    };
    // t(fa): ترجمه‌ی یک رشته برای استفاده در کد (اگر نبود، همان فارسی)
    window.t = function (fa) { if (LANG === 'fa') return fa; var v = dget(String(fa).trim()); return v == null ? fa : v; };
    window.getLang = function () { return LANG; };
    window.getLangDir = function () { return META[LANG].dir; };

    // ---- ترجمه‌ی جمله‌های حکم (قالب با جای‌خالیِ شکل «§S» و عدد §N) ----
    var VTPL = {};
    var TARGETDIG = { ar: '٠١٢٣٤٥٦٧٨٩', ur: '۰۱۲۳۴۵۶۷۸۹', en: '0123456789', tr: '0123456789', az: '0123456789' };
    function digitsFor(L, s) { var tt = TARGETDIG[L]; if (!tt) return s; return s.replace(/[۰-۹]/g, function (d) { return tt[d.charCodeAt(0) - 0x6F0]; }); }
    // نرمال‌سازیِ حروفِ فارسی‌نویس به شکلِ مقصد در خروجیِ نهایی (مثلاً حروفِ ابجدِ نام: ک⟶ك، ی⟶ي)
    var LETTERFIX = { ar: { 'ک': 'ك', 'ی': 'ي' } };
    function fixLetters(L, s) { var m = LETTERFIX[L]; if (!m) return s; return s.replace(/[کی]/g, function (c) { return m[c] || c; }); }
    function normKey(html) { return html.replace(/«[^»]*»/g, '«§S»').replace(/[۰-۹]+/g, '§N'); }
    // نگاشتِ نامِ شانزده شکل از فارسی به زبان مقصد، برای بازگذاری داخل «...»
    var SHAPEMAP = {
        ar: {
            'لحیان': 'لحيان', 'حمره': 'حمرة', 'نصره الخارج': 'نصرة الخارج', 'بیاض': 'بياض',
            'قبض الخارج': 'قبض الخارج', 'اجتماع': 'اجتماع', 'عتبه الخارج': 'عتبة الخارج', 'انکیس': 'انكيس',
            'عقله': 'عقلة', 'قبض الداخل': 'قبض الداخل', 'فرح': 'فرح', 'نصره الداخل': 'نصرة الداخل',
            'نقی الخد': 'نقي الخد', 'عتبه الداخل': 'عتبة الداخل', 'طریق': 'طريق', 'جماعت': 'جماعة'
        }
    };
    function trShape(tok) {
        var m = SHAPEMAP[LANG]; if (!m) return tok;
        var inner = tok.replace(/^«|»$/g, '');
        return m[inner] != null ? '«' + m[inner] + '»' : tok;
    }
    // برچسب‌هایی که فهرست شکل بی‌گیومه دارند (نام شکل‌ها با کاما جدا شده‌اند)
    var SHAPELABELS = { ar: { 'امّهات': 'الأمّهات', 'امهات': 'الأمّهات' } };
    // اگر گره فقط از برچسب + نام شکل‌ها + جداکننده ساخته شده باشد، هر شکل را نگاشت کن (ایمن برای نثر)
    function trShapeSweep(key) {
        var m = SHAPEMAP[LANG]; if (!m) return null;
        var labels = SHAPELABELS[LANG] || {};
        var shapeNames = Object.keys(m).sort(function (a, b) { return b.length - a.length; });
        var labelNames = Object.keys(labels).sort(function (a, b) { return b.length - a.length; });
        function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        var rest = key;
        for (var li = 0; li < labelNames.length; li++) rest = rest.split(labelNames[li]).join('');
        for (var si = 0; si < shapeNames.length; si++) rest = rest.split(shapeNames[si]).join('');
        if (/[پچژگکیآ-ی]/.test(rest.replace(/[\s،,:·؛.\-—()]/g, ''))) return null; // چیزی جز شکل/برچسب ماند ⟶ رها کن
        var out = key;
        for (var li2 = 0; li2 < labelNames.length; li2++) out = out.replace(new RegExp(esc(labelNames[li2]), 'g'), labels[labelNames[li2]]);
        for (var si2 = 0; si2 < shapeNames.length; si2++) out = out.replace(new RegExp(esc(shapeNames[si2]), 'g'), m[shapeNames[si2]]);
        return out === key ? null : digitsFor(LANG, out);
    }
    window.registerVerdicts = function (lang, obj) {
        VTPL[lang] = VTPL[lang] || {};
        for (var k in obj) if (obj.hasOwnProperty(k)) VTPL[lang][k] = obj[k];
        if (lang === LANG) document.dispatchEvent(new CustomEvent('i18n:changed'));
    };
    function trVerdict(html) {
        if (LANG === 'fa' || !html) return null;
        var tbl = VTPL[LANG]; if (!tbl) return null;
        var tpl = tbl[normKey(html)]; if (tpl == null) return null;
        var shapes = []; html.replace(/«[^»]*»/g, function (m) { shapes.push(m); return m; });
        var nums = []; html.replace(/«[^»]*»/g, '«§S»').replace(/[۰-۹]+/g, function (m) { nums.push(m); return m; });
        var i = 0, j = 0;
        var out = tpl.replace(/«§S»/g, function () { return shapes[i] !== undefined ? trShape(shapes[i++]) : '«§S»'; })
                     .replace(/§N/g, function () { return nums[j] !== undefined ? nums[j++] : ''; });
        return digitsFor(LANG, out);
    }
    window.trHtml = function (html) {
        var r = trVerdict(html); return r == null ? html : r;
    };

    // ---- جابه‌جایی متن یک گره ----
    function doNode(node) {
        var p = node.parentNode; if (!p) return;
        var tag = p.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') return;
        if (p.closest && p.closest('[data-no-i18n]')) return;
        var raw = node.__fa != null ? node.__fa : node.nodeValue;
        if (!raw || !/\S/.test(raw)) return;
        if (LANG === 'fa') { if (node.__fa != null) { node.nodeValue = node.__fa; } return; }
        var key = raw.trim(), v = (DICT[LANG] || {})[key];
        if (v == null) { var vv = trVerdict(key); if (vv != null && vv !== key) v = vv; }
        if (v == null) { var vs = trShapeSweep(key); if (vs != null && vs !== key) v = vs; }
        if (v != null) v = fixLetters(LANG, v);
        else { var fx = fixLetters(LANG, key); if (fx !== key) v = fx; } // تورِ ایمنی: حروفِ فارسی‌نویسِ پراکنده (مثلِ نامِ شکل در متنِ ساختهٔ اپ) را هم عربی کن
        if (v != null) {
            if (node.__fa == null) node.__fa = raw;
            node.nodeValue = raw.replace(key, v);
        } else if (node.__fa != null) {
            node.nodeValue = node.__fa; // در این زبان ترجمه ندارد ⟶ فارسی بماند
        }
    }
    function doAttrs(el) {
        if (!el.getAttribute) return;
        for (var i = 0; i < ATTRS.length; i++) {
            var a = ATTRS[i], cur = el.getAttribute(a); if (cur == null) continue;
            var store = '__fa_' + a, raw = el[store] != null ? el[store] : cur;
            if (!/\S/.test(raw)) continue;
            if (LANG === 'fa') { if (el[store] != null) el.setAttribute(a, el[store]); continue; }
            var key = raw.trim(), v = (DICT[LANG] || {})[key];
            if (v == null) { var vv = trVerdict(key); if (vv != null && vv !== key) v = vv; }
            if (v == null) { var vs = trShapeSweep(key); if (vs != null && vs !== key) v = vs; }
            if (v != null) v = fixLetters(LANG, v);
            else { var fx = fixLetters(LANG, key); if (fx !== key) v = fx; }
            if (v != null) { if (el[store] == null) el[store] = raw; el.setAttribute(a, raw.replace(key, v)); }
            else if (el[store] != null) el.setAttribute(a, el[store]);
        }
    }
    function walk(root) {
        if (root.nodeType === 3) { doNode(root); return; }
        if (root.nodeType !== 1) return;
        if (root.getAttribute) doAttrs(root);
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var n, list = [];
        while ((n = tw.nextNode())) list.push(n);
        for (var i = 0; i < list.length; i++) doNode(list[i]);
        var withAttr = root.querySelectorAll ? root.querySelectorAll('[aria-label],[placeholder],[title]') : [];
        for (var j = 0; j < withAttr.length; j++) doAttrs(withAttr[j]);
    }
    // ---- دیدبان تغییرات DOM (کارت‌ها و تفسیرها که با جاوااسکریپت ساخته می‌شوند) ----
    var mo = null;
    var OBS_OPTS = { childList: true, subtree: true, attributes: true, attributeFilter: ATTRS };
    // هنگام جابه‌جایی متنِ خودمان، دیدبان را قطع می‌کنیم تا حلقه‌ی بی‌پایان رخ ندهد
    function guarded(work) {
        if (mo) mo.disconnect();
        try { work(); } finally { if (mo && document.body) { mo.takeRecords(); mo.observe(document.body, OBS_OPTS); } }
    }
    function retranslate() { if (document.body) guarded(function () { walk(document.body); }); }
    function fireChanged() { document.dispatchEvent(new CustomEvent('i18n:changed')); }
    // بارگذاری فایل‌های یک زبان: پوسته و سپس جمله‌های حکم
    function loadLangFiles(lang, done) {
        loaded[lang] = true;
        var files = ['lang/' + lang + '.js', 'lang/' + lang + '.verdicts.js'], n = 0, left = files.length;
        files.forEach(function (src) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = s.onerror = function () { if (--left === 0 && done) done(); };
            document.head.appendChild(s);
        });
    }
    function startObserver() {
        if (mo || !window.MutationObserver) return;
        mo = new MutationObserver(function (muts) {
            if (LANG === 'fa') return;
            guarded(function () {
                for (var i = 0; i < muts.length; i++) {
                    var m = muts[i];
                    if (m.type === 'attributes') { doAttrs(m.target); }
                    else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
                }
            });
        });
        mo.observe(document.body, OBS_OPTS);
    }

    // ---- تغییر زبان ----
    function setLang(lang) {
        if (!META[lang]) return;
        LANG = lang;
        try { localStorage.setItem('niyat-lang', lang); } catch (e) {}
        document.documentElement.lang = lang;
        document.documentElement.dir = META[lang].dir;
        document.documentElement.setAttribute('data-lang', lang);
        if (!loaded[lang]) { loadLangFiles(lang, function () { retranslate(); syncPicker(); fireChanged(); }); }
        else { retranslate(); fireChanged(); }
        syncPicker();
    }
    window.setLang = setLang;

    // ---- انتخابگر زبان در نوار بالا ----
    var pickerBtn = null, pickerMenu = null;
    function buildPicker() {
        var host = document.querySelector('.theme-wrap') || document.querySelector('.tb-inner') || document.querySelector('header');
        if (!host) return;
        var wrap = document.createElement('div');
        wrap.className = 'lang-wrap';
        wrap.innerHTML =
            '<button type="button" class="icon-btn lang-btn" id="langBtn" aria-haspopup="true" aria-expanded="false" title="زبان / Language" data-no-i18n>' +
            '<span class="lang-globe" aria-hidden="true">🌐</span><span class="lang-cur" id="langCur"></span></button>' +
            '<div class="lang-menu" id="langMenu" role="menu" hidden data-no-i18n></div>';
        host.insertBefore(wrap, host.firstChild);
        pickerBtn = wrap.querySelector('#langBtn');
        pickerMenu = wrap.querySelector('#langMenu');
        pickerMenu.innerHTML = ORDER.map(function (code) {
            return '<button type="button" role="menuitem" data-lang="' + code + '">' +
                '<span>' + META[code].label + '</span>' +
                (code === 'fa' ? '' : '<span class="lang-tag">' + code.toUpperCase() + '</span>') + '</button>';
        }).join('');
        pickerBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            var open = pickerMenu.hasAttribute('hidden');
            if (open) { pickerMenu.removeAttribute('hidden'); pickerBtn.setAttribute('aria-expanded', 'true'); }
            else { pickerMenu.setAttribute('hidden', ''); pickerBtn.setAttribute('aria-expanded', 'false'); }
        });
        pickerMenu.addEventListener('click', function (e) {
            var b = e.target.closest('[data-lang]'); if (!b) return;
            setLang(b.dataset.lang);
            pickerMenu.setAttribute('hidden', ''); pickerBtn.setAttribute('aria-expanded', 'false');
        });
        document.addEventListener('click', function () { if (pickerMenu) { pickerMenu.setAttribute('hidden', ''); pickerBtn.setAttribute('aria-expanded', 'false'); } });
        if (!document.getElementById('i18n-css')) {
            var st = document.createElement('style'); st.id = 'i18n-css';
            st.textContent =
                '.lang-wrap{position:relative;display:inline-block}' +
                '.lang-btn{display:inline-flex;align-items:center;gap:4px;font-size:14px;line-height:1}' +
                '.lang-cur{font-size:11px;font-weight:800;letter-spacing:.5px}' +
                '.lang-menu{position:absolute;top:calc(100% + 6px);inset-inline-end:0;z-index:1200;min-width:170px;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.18);padding:6px;max-height:70vh;overflow:auto}' +
                '.lang-menu button{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;background:none;color:var(--ink,#222);font:inherit;font-size:14px;cursor:pointer;border-radius:8px;text-align:start}' +
                '.lang-menu button:hover{background:var(--surface-2,#f1efe9)}' +
                '.lang-menu .lang-tag{font-size:10px;font-weight:700;color:var(--muted,#888);border:1px solid var(--line-2,#e3e0d8);border-radius:6px;padding:1px 5px}' +
                '.lang-menu button[aria-current="true"]{background:var(--gold-soft,#f6edd6);font-weight:800}' +
                /* روی موبایل: شیتِ پایین‌صفحه تا همیشه در دسترس باشد و کنار لبه نیفتد */
                '@media (max-width:760px){' +
                '.lang-menu{position:fixed;inset-inline-end:auto;left:12px;right:12px;top:auto;bottom:calc(var(--tabbar-h,64px) + 12px);min-width:0;max-height:60vh;border-radius:18px;padding:8px;box-shadow:0 -8px 32px rgba(0,0,0,.3);animation:langUp .18s ease}' +
                '.lang-menu::before{content:"";display:block;width:42px;height:4px;border-radius:999px;background:var(--line-2,#ddd);margin:3px auto 9px}' +
                '.lang-menu button{padding:14px 14px;font-size:16px}' +
                '.lang-menu .lang-tag{font-size:11px;padding:2px 7px}' +
                '}' +
                '@keyframes langUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}';
            document.head.appendChild(st);
        }
    }
    function syncPicker() {
        if (pickerBtn) { var c = document.getElementById('langCur'); if (c) c.textContent = LANG === 'fa' ? '' : LANG.toUpperCase(); }
        if (pickerMenu) {
            var bs = pickerMenu.querySelectorAll('[data-lang]');
            for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-current', bs[i].dataset.lang === LANG ? 'true' : 'false');
        }
    }

    function init() {
        document.documentElement.lang = LANG;
        document.documentElement.dir = META[LANG].dir;
        document.documentElement.setAttribute('data-lang', LANG);
        buildPicker();
        syncPicker();
        startObserver();
        if (LANG !== 'fa') {
            if (loaded[LANG]) { retranslate(); fireChanged(); }
            else loadLangFiles(LANG, function () { retranslate(); fireChanged(); });
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
