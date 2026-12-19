#!/usr/bin/env node
/* Single source of truth: site.config.json  →  `node build.mjs`  →  index.html + admin/index.html
   Fills <title>, meta/og/twitter tags, every data-site="…" text, stat counters and the
   window.SITE data block. Run it after editing site.config.json, then commit & push. */
import fs from 'node:fs';
const cfgRaw = JSON.parse(fs.readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));
const vars = { name: cfgRaw.name, ...cfgRaw.stats };
const fill = v => typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m)
  : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v;
const C = fill(cfgRaw);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = s => esc(s).replace(/"/g, '&quot;');
const title = `${C.name} — ${C.role.en}`;
const rt = {                                   // runtime object exposed as window.SITE
  name: C.name, initials: C.initials, url: C.url, timezone: C.timezone, role: C.role, description: C.description,
  summary: C.summary, stats: C.stats,
  ar: { role: C.role.ar, ft_a: C.footerRole.ar, lede: C.lede.ar, markets_l: C.markets.ar, cairo: C.city.ar }
};
const textKeys = { name: C.name, initials: C.initials || '', role: C.role.en, footerRole: C.footerRole.en,
  lede: C.lede.en, markets: C.markets.en, city: C.city.en };

function build(file, full) {
  let h = fs.readFileSync(file, 'utf8');
  h = h.replace(/\/\*SITE:DATA\*\/[\s\S]*?\/\*SITE:END\*\//, '/*SITE:DATA*/' + JSON.stringify(rt).replace(/</g, '\\u003c') + '/*SITE:END*/');
  if (full) {
    h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
    const meta = (sel, val) => { h = h.replace(new RegExp(`(<meta ${sel} content=")[^"]*(")`), (m, a, b) => a + attr(val) + b) };
    meta('name="description"', C.description);
    meta('property="og:title"', title); meta('name="twitter:title"', title);
    meta('property="og:site_name"', C.name); meta('property="og:url"', C.url);
    meta('property="og:description"', C.summary); meta('name="twitter:description"', C.summary);
    // data-site="key" → element text
    h = h.replace(/(<([a-z0-9]+)\b[^>]*\bdata-site="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g,
      (m, open, tag, key, inner, close) => key in textKeys ? open + esc(textKeys[key]) + close : m);
    // stat counters
    h = h.replace(/(<span class="count" data-to=")[^"]*(" data-site-stat="(\w+)")/g,
      (m, a, b, key) => key in C.stats ? a + C.stats[key] + b : m);
    // letters of the splash name + aria labels
    const letters = [...C.name].map((ch, i) => ch === ' ' ? '<span class="gap" aria-hidden="true"></span>'
      : `<span aria-hidden="true" style="--i:${i}">${esc(ch)}</span>`).join('');
    h = h.replace(/(<div class="sp-name" aria-label=")[^"]*(">)[\s\S]*?(<\/div>)/, (m, a, b, c) => a + attr(C.name) + b + letters + c);
    h = h.replace(/(<a class="brand"[^>]*aria-label=")[^"]*(")/, (m, a, b) => a + attr(C.name + ' — home') + b);
  } else {
    h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>Portfolio Admin — ${esc(C.name)}</title>`);
    h = h.replace(/(<div class="sp-name" aria-label=")[^"]*(")/, (m, a, b) => a + attr(C.name) + b);
    h = h.replace(/(id="brandName">)[^<]*<b>[^<]*<\/b>[^<]*(<\/div>)/, (m, a, b) => {
      const w = C.name.split(' '); const last = w.pop(); return `${a}${esc(w.join(' '))} <b>${esc(last)}</b> Admin${b}` });
    h = h.replace(/(data-site="initials">)[^<]*(<)/g, (m, a, b) => a + esc(C.initials) + b);
  }
  fs.writeFileSync(file, h);
  console.log('built', file);
}
const here = p => new URL(p, import.meta.url).pathname;
build(here('./index.html'), true);
build(here('./admin/index.html'), false);
