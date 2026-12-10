#!/usr/bin/env node
/*
 * NAHOM accessibility checks: contrast, touch target size, screen reader audit.
 * Static (source) analysis of every screen and the components it imports.
 *
 *   node scripts/a11y/audit.js [--json out.json] [--report out.md] [--root dir]
 */
const fs = require('fs');
const path = require('path');
const babel = require('@babel/parser');
const C = require('./colors');

const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const ROOT = arg('--root') ? path.resolve(arg('--root')) : C.ROOT;
const MODES = ['light', 'dark'];

// ---------------------------------------------------------------- files
const walkDir = (dir, out = []) => {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/node_modules|__tests__|__mocks__/.test(e.name)) walkDir(p, out);
    } else if (/\.(t|j)sx?$/.test(e.name) && !/\.(test|spec)\.|\.d\.ts$/.test(e.name)) out.push(p);
  }
  return out;
};
const files = ['app', 'components', 'src', 'lib'].flatMap((d) => walkDir(path.join(ROOT, d)));
const rel = (f) => path.relative(ROOT, f);

const asts = new Map();
const parse = (f) => {
  if (!asts.has(f)) {
    const code = fs.readFileSync(f, 'utf8');
    try {
      asts.set(f, babel.parse(code, { sourceType: 'module', plugins: ['jsx', 'typescript'] }));
    } catch (e) {
      console.error(`UNPARSEABLE ${rel(f)}: ${e.message}`);
      asts.set(f, babel.parse('', { sourceType: 'module' }));
    }
  }
  return asts.get(f);
};

// ---------------------------------------------------------------- AST helpers
const walk = (node, fn, parent) => {
  if (!node || typeof node.type !== 'string') return;
  if (fn(node, parent) === false) return;
  for (const k in node) {
    if (k === 'leadingComments' || k === 'trailingComments' || k === 'loc') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => walk(c, fn, node));
    else if (v && typeof v.type === 'string') walk(v, fn, node);
  }
};
const tagName = (el) => {
  const n = el.openingElement.name;
  if (n.type === 'JSXIdentifier') return n.name;
  if (n.type === 'JSXMemberExpression') return `${n.object.name}.${n.property.name}`;
  return '';
};
const attr = (el, name) =>
  el.openingElement.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name);
const hasSpread = (el) => el.openingElement.attributes.some((a) => a.type === 'JSXSpreadAttribute');
const attrExpr = (a) => (a && a.value ? (a.value.type === 'JSXExpressionContainer' ? a.value.expression : a.value) : null);
const literal = (e) => {
  if (!e) return undefined;
  if (e.type === 'StringLiteral' || e.type === 'NumericLiteral' || e.type === 'BooleanLiteral') return e.value;
  return undefined;
};
const attrIsFalse = (el, n) => literal(attrExpr(attr(el, n))) === false;

// ---------------------------------------------------------------- class variants
// A variant is { cls: string, conds: {exprSource: boolean} } so that correlated
// ternaries (parent background / child text) are only paired when compatible.
const compatible = (a, b) => Object.keys(a).every((k) => !(k in b) || a[k] === b[k]);
const combine = (list, next, cap = 48) => {
  const out = [];
  for (const x of list)
    for (const y of next) {
      if (!compatible(x.conds, y.conds)) continue;
      out.push({ cls: `${x.cls} ${y.cls}`, conds: { ...x.conds, ...y.conds } });
      if (out.length >= cap) return out;
    }
  return out.length ? out : list;
};
const one = (cls = '') => [{ cls, conds: {} }];

function variants(e, src, consts, depth = 0) {
  if (!e || depth > 6) return one();
  const text = (n) => src.slice(n.start, n.end).replace(/\s+/g, '');
  const withCond = (list, test, val) => {
    let t = text(test);
    if (t.startsWith('!') && !t.startsWith('!=')) {
      t = t.slice(1);
      val = !val;
    }
    return list
      .filter((v) => !(t in v.conds) || v.conds[t] === val)
      .map((v) => ({ cls: v.cls, conds: { ...v.conds, [t]: val } }));
  };
  const rec = (n) => variants(n, src, consts, depth + 1);
  switch (e.type) {
    case 'StringLiteral':
      return one(e.value);
    case 'TemplateLiteral': {
      let acc = one();
      e.quasis.forEach((q, i) => {
        acc = combine(acc, one(q.value.raw));
        if (e.expressions[i]) acc = combine(acc, rec(e.expressions[i]));
      });
      return acc;
    }
    case 'ConditionalExpression':
      return [...withCond(rec(e.consequent), e.test, true), ...withCond(rec(e.alternate), e.test, false)];
    case 'LogicalExpression':
      if (e.operator === '&&') return [...withCond(rec(e.right), e.left, true), ...withCond(one(), e.left, false)];
      return rec(e.right);
    case 'CallExpression':
      if (e.callee.name === 'cn' || e.callee.name === 'clsx' || e.callee.name === 'twMerge') {
        return e.arguments.reduce((acc, a) => combine(acc, rec(a)), one());
      }
      {
        // cva() helpers: use the base classes they always apply
        const def = consts.get(e.callee.name);
        if (def && def.type === 'CallExpression' && def.callee.name === 'cva') return rec(def.arguments[0]);
      }
      return one();
    case 'ArrayExpression':
      return e.elements.reduce((acc, a) => combine(acc, rec(a)), one());
    case 'Identifier':
      return consts.has(e.name) ? rec(consts.get(e.name)) : one();
    case 'ArrowFunctionExpression':
      return e.body.type !== 'BlockStatement' ? rec(e.body) : one();
    default:
      return one();
  }
}

// ---------------------------------------------------------------- style parsing
const SPACING = { touch: 44, 'control-sm': 40, control: 48, 'control-lg': 54, screen: 16, section: 24, px: 1 };
const px = (v) => {
  if (v in SPACING) return SPACING[v];
  const arb = v.match(/^\[([\d.]+)(px)?\]$/);
  if (arb) return +arb[1];
  if (/^[\d.]+$/.test(v)) return +v * 4;
  return null;
};
const FONT = {
  micro: [10, 14], caption: [11.5, 15], '2xs': [12, 16], xs: [13.5, 18], sm: [15.5, 21], base: [17, 23],
  lg: [19, 25], xl: [21.5, 27], '2xl': [25, 30], '3xl': [29, 35], '4xl': [34, 40], '5xl': [48, 52], '6xl': [60, 64],
};

/** Classes that apply on a phone at rest, for one colour mode. */
function activeClasses(cls, mode) {
  const base = [];
  const over = [];
  for (const raw of cls.split(/\s+/).filter(Boolean)) {
    const parts = raw.split(':');
    const name = parts.pop().replace(/^!/, '');
    if (parts.length === 0) base.push(name);
    else if (parts.every((p) => p === 'dark' || p === 'phone-md' || p === 'phone-sm')) {
      if (parts.includes('dark') && mode !== 'dark') continue;
      over.push(name);
    }
  }
  return [...base, ...over];
}
const lastColor = (list, prefix, kind, mode) => {
  let found = null;
  for (const c of list) {
    if (!c.startsWith(prefix)) continue;
    const col = C.classColor(kind, c.slice(prefix.length), mode);
    if (col) found = col;
  }
  return found;
};
const fontInfo = (list) => {
  let size = null;
  let line = null;
  let bold = null;
  for (const c of list) {
    const m = c.match(/^text-(.+)$/);
    if (m && FONT[m[1]]) [size, line] = FONT[m[1]];
    else if (m && /^\[[\d.]+(px)?\]$/.test(m[1])) {
      size = px(m[1]);
      line = Math.round(size * 1.35);
    }
    if (/^font-(bold|extrabold|black)$/.test(c)) bold = true;
    if (/^font-(normal|medium|sans|light|semibold)$/.test(c)) bold = false;
  }
  return { size, line, bold };
};

// ---------------------------------------------------------------- components
const PRESSABLE = /^(Animated\.)?(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|TouchableNativeFeedback|AnimatedPressable|AnimatedTouchable|ScalePressable|PressableScale|GHPressable|RNPressable)$/;
const TEXT_TAGS = /^(Text|Animated\.Text|RNText|AppText|ThemedText|TextInput)$/;
const INPUT_TAGS = /^(TextInput|BottomSheetTextInput|RNTextInput)$/;

let issues = [];
const unverified = new Set();
const add = (check, file, node, kind, message, extra = {}) =>
  issues.push({ check, file: rel(file), line: node.loc.start.line, start: node.start, kind, message, ...extra });

/** Rough description of a control, for plain English messages. */
function describe(el) {
  let words = '';
  let icon = '';
  walk(el, (n) => {
    if (n.type === 'JSXText' && n.value.trim() && !words) words = n.value.trim().replace(/\s+/g, ' ');
    if (n.type === 'CallExpression' && /^(t|translateText)$/.test(n.callee.name || '') && !words) {
      const s = literal(n.arguments[0]);
      if (s) words = s;
    }
    if (n.type === 'JSXElement' && n !== el && !icon) {
      const t = tagName(n);
      if (!/^(View|Text|Animated\.View|LinearGradient)$/.test(t)) icon = t;
    }
  });
  const handler = attrExpr(attr(el, 'onPress'));
  const handlerName = handler && handler.type === 'Identifier' ? handler.name : '';
  if (words) return `"${words.slice(0, 40)}"`;
  if (icon) return `the ${icon} icon button`;
  if (handlerName) return `the control that runs ${handlerName}`;
  return 'a control';
}

const containsText = (el) => {
  let found = false;
  walk(el, (n, p) => {
    if (found) return false;
    if (n.type === 'JSXText' && n.value.trim()) found = true;
    if (n.type === 'JSXElement' && n !== el) {
      const t = tagName(n);
      if (TEXT_TAGS.test(t) && n.children.length) found = true;
      if (attr(n, 'label') || attr(n, 'title') || attr(n, 'accessibilityLabel')) found = true;
    }
    // {children}, {label}, {renderX()} can all render text
    if (n.type === 'JSXExpressionContainer' && p && p.type === 'JSXElement') {
      const x = n.expression;
      const s = x.type === 'Identifier' ? x.name : x.type === 'MemberExpression' ? x.property.name : '';
      if (/^(children|label|title|content)$/.test(s || '')) found = true;
      if (x.type === 'CallExpression' && /^render/.test(x.callee.name || '')) found = true;
    }
  });
  return found;
};

/** Estimated rendered [width, height]; null means "cannot tell / flexible". */
function measure(el, ctx, depth = 0) {
  const tag = tagName(el);
  const cnAttr = attr(el, 'className');
  const vs = cnAttr ? variants(attrExpr(cnAttr), ctx.src, ctx.consts) : one();
  const cls = activeClasses(vs[0].cls, 'light');
  let w = null;
  let h = null;
  let minW = null;
  let minH = null;
  let pl = 0, pr = 0, pt = 0, pb = 0, gap = 0, row = false, flexW = false, flexH = false;
  for (const c of cls) {
    let m;
    if ((m = c.match(/^(w|h|size|min-w|min-h)-(.+)$/))) {
      const v = px(m[2]);
      if (m[2] === 'full' || /^\d+\/\d+$/.test(m[2])) {
        if (m[1] === 'w') flexW = true;
        if (m[1] === 'h') flexH = true;
      }
      if (v == null) continue;
      if (m[1] === 'w') w = v;
      if (m[1] === 'h') h = v;
      if (m[1] === 'size') w = h = v;
      if (m[1] === 'min-w') minW = v;
      if (m[1] === 'min-h') minH = v;
    } else if ((m = c.match(/^(p|px|py|pt|pb|pl|pr|ps|pe)-(.+)$/))) {
      const v = px(m[2]) ?? 0;
      const k = m[1];
      if (k === 'p') pl = pr = pt = pb = v;
      if (k === 'px') pl = pr = v;
      if (k === 'py') pt = pb = v;
      if (k === 'pt') pt = v;
      if (k === 'pb') pb = v;
      if (k === 'pl' || k === 'ps') pl = v;
      if (k === 'pr' || k === 'pe') pr = v;
    } else if ((m = c.match(/^gap-(.+)$/))) gap = px(m[1]) ?? 0;
    else if (c === 'flex-row' || c === 'flex-row-reverse') row = true;
    else if (/^(flex-1|self-stretch|grow|flex-grow)$/.test(c)) flexW = true;
    else if (c === 'absolute') ctx.absolute = true;
  }
  if (cls.includes('absolute') && cls.includes('inset-0')) flexW = flexH = true;

  // numeric inline styles
  const styleExpr = attrExpr(attr(el, 'style'));
  const readObj = (o) => {
    if (!o) return;
    if (o.type === 'ArrayExpression') return o.elements.forEach(readObj);
    if (o.type === 'Identifier' && ctx.consts.has(o.name)) return readObj(ctx.consts.get(o.name));
    if (o.type === 'ArrowFunctionExpression') return readObj(o.body);
    if (o.type === 'ConditionalExpression') return readObj(o.consequent);
    if (o.type !== 'ObjectExpression') {
      if (o.type === 'MemberExpression' || o.type === 'ArrowFunctionExpression') ctx.opaque = true;
      return;
    }
    for (const p of o.properties) {
      if (p.type !== 'ObjectProperty') continue;
      const k = p.key.name;
      const v = literal(p.value);
      if (typeof v !== 'number') {
        if (/^(width|height|flex)$/.test(k)) {
          if (k === 'width') flexW = true;
          if (k === 'height') flexH = true;
        }
        continue;
      }
      if (k === 'width') w = v;
      if (k === 'height') h = v;
      if (k === 'minWidth') minW = v;
      if (k === 'minHeight') minH = v;
      if (k === 'padding') pl = pr = pt = pb = v;
      if (k === 'paddingVertical') pt = pb = v;
      if (k === 'paddingHorizontal') pl = pr = v;
      if (k === 'flex') flexW = true;
    }
  };
  readObj(styleExpr);

  // intrinsic content
  let cw = null;
  let ch = null;
  const sizeProp = literal(attrExpr(attr(el, 'size')));
  if (TEXT_TAGS.test(tag)) {
    const f = fontInfo(cls);
    ch = f.line || 21;
    const staticText = el.children.every((c) => c.type === 'JSXText');
    const s = el.children.map((c) => (c.type === 'JSXText' ? c.value.trim() : '')).join('');
    cw = staticText ? s.length * (f.size || 15.5) * 0.55 : null;
    if (cw === null) flexW = flexW || false;
  } else if (!/^(View|Animated\.View|LinearGradient|BlurView|SafeAreaView)$/.test(tag) && !PRESSABLE.test(tag)) {
    // icons and unknown components
    const looksIcon = attr(el, 'size') || attr(el, 'color') || attr(el, 'strokeWidth');
    if (looksIcon && !el.children.length) cw = ch = typeof sizeProp === 'number' ? sizeProp : 20;
    else if (!el.children.length && (w == null || h == null)) {
      ctx.unknown = true;
    }
  }
  if (!TEXT_TAGS.test(tag) && el.children.length && depth < 6) {
    const kids = [];
    let unknownKid = false;
    const collect = (n) => {
      if (!n) return;
      if (n.type === 'JSXElement') {
        const sub = { ...ctx, absolute: false, unknown: false };
        const m = measure(n, sub, depth + 1);
        if (sub.unknown) unknownKid = true;
        if (!sub.absolute) kids.push(m);
      } else if (n.type === 'JSXFragment') n.children.forEach(collect);
      else if (n.type === 'JSXExpressionContainer') collect(n.expression);
      else if (n.type === 'ConditionalExpression') {
        const before = kids.length;
        collect(n.consequent);
        if (kids.length === before) collect(n.alternate);
      } else if (n.type === 'LogicalExpression') collect(n.right);
      else if (n.type === 'JSXText') {
        if (n.value.trim()) kids.push([n.value.trim().length * 8, 21]);
      } else if (n.type !== 'JSXEmptyExpression' && n.type !== 'NullLiteral') unknownKid = true;
    };
    el.children.forEach(collect);
    if (unknownKid) ctx.unknown = true;
    if (kids.length) {
      const sum = (i) => kids.reduce((a, k) => a + (k[i] ?? 0), 0) + gap * (kids.length - 1);
      const max = (i) => Math.max(...kids.map((k) => k[i] ?? 0));
      cw = row ? sum(0) : max(0);
      ch = row ? max(1) : sum(1);
      if (kids.some((k) => k[0] == null)) cw = null;
    }
  }
  let outW = w ?? (cw != null ? cw + pl + pr : null);
  let outH = h ?? (ch != null ? ch + pt + pb : null);
  if (minW != null) outW = Math.max(outW ?? 0, minW);
  if (minH != null) outH = Math.max(outH ?? 0, minH);
  if (flexW && w == null) outW = null;
  if (flexH && h == null) outH = null;
  return [outW, outH];
}

const hitSlopOf = (el, consts) => {
  let e = attrExpr(attr(el, 'hitSlop'));
  if (!e) return { x: 0, y: 0 };
  if (e.type === 'Identifier' && consts.has(e.name)) e = consts.get(e.name);
  if (e.type === 'NumericLiteral') return { x: e.value * 2, y: e.value * 2 };
  if (e.type === 'ObjectExpression') {
    const o = {};
    for (const p of e.properties) o[p.key?.name] = literal(p.value) || 0;
    return { x: (o.left || 0) + (o.right || 0), y: (o.top || 0) + (o.bottom || 0) };
  }
  return { x: 22, y: 22 };
};

// ---------------------------------------------------------------- contrast
const canvas = () => ({
  bg: { light: C.vars.light.background, dark: C.vars.dark.background },
  fg: { light: null, dark: null },
  size: null,
  bold: null,
  conds: {},
  unknownBg: false,
  disabled: false,
});

const colorFromExpr = (e, mode, src, consts, depth = 0) => {
  if (!e || depth > 4) return [];
  if (e.type === 'StringLiteral') {
    const c = C.parseColor(e.value);
    return c ? [{ color: c, mode: null }] : [];
  }
  if (e.type === 'MemberExpression' && e.object.name === 'colors' && C.palette[mode][e.property.name]) {
    return [{ color: C.palette[mode][e.property.name] }];
  }
  if (e.type === 'ConditionalExpression') {
    const t = src.slice(e.test.start, e.test.end);
    if (/^!?\s*isDark(Mode)?$/.test(t.trim()) || /^(colorScheme|scheme)\s*===\s*'dark'$/.test(t)) {
      const darkBranch = t.trim().startsWith('!') ? e.alternate : e.consequent;
      const lightBranch = t.trim().startsWith('!') ? e.consequent : e.alternate;
      return colorFromExpr(mode === 'dark' ? darkBranch : lightBranch, mode, src, consts, depth + 1);
    }
    return []; // state-dependent colour: not resolvable without correlation
  }
  return [];
};

/** Fill and label classes of every <Button variant>, read from components/ui/button.tsx. */
function buttonVariantClasses() {
  const file = path.join(ROOT, 'components/ui/button.tsx');
  if (!fs.existsSync(file)) return {};
  const code = fs.readFileSync(file, 'utf8');
  const tables = [];
  walk(parse(file), (n) => {
    if (n.type === 'ObjectProperty' && n.key.name === 'variant' && n.value.type === 'ObjectExpression') tables.push(n.value);
  });
  const read = (obj) => {
    const out = {};
    for (const p of obj?.properties || []) {
      const strings = [];
      walk(p.value, (x) => {
        if (x.type === 'ConditionalExpression') return false;
        if (x.type === 'StringLiteral') strings.push(x.value);
      });
      out[p.key.name || p.key.value] = strings.join(' ');
    }
    return out;
  };
  const [fill, label] = tables.map(read);
  return Object.fromEntries(Object.keys(fill || {}).map((k) => [k, `${fill[k]} ${label?.[k] || ''}`]));
}
let BUTTONS = null;

const condKey = (src, test, val) => {
  let t = src.slice(test.start, test.end).replace(/\s+/g, '');
  if (t.startsWith('!') && !t.startsWith('!=')) {
    t = t.slice(1);
    val = !val;
  }
  return [t, val];
};
const given = (states, src, test, val) => {
  // "a && b" being true means each operand is true
  if (val && test.type === 'LogicalExpression' && test.operator === '&&')
    return given(given(states, src, test.left, true), src, test.right, true);
  const [t, v] = condKey(src, test, val);
  return states.filter((s) => !(t in s.conds) || s.conds[t] === v).map((s) => ({ ...s, conds: { ...s.conds, [t]: v } }));
};

/** Visit a JSX child, keeping track of the condition that renders it. */
function visitChild(file, src, consts, c, states, info) {
  if (!c || !states.length) return;
  if (c.type === 'JSXElement') return contrastVisit(file, src, consts, c, states, info);
  if (c.type === 'JSXExpressionContainer') return visitChild(file, src, consts, c.expression, states, info);
  if (c.type === 'ConditionalExpression') {
    visitChild(file, src, consts, c.consequent, given(states, src, c.test, true), info);
    return visitChild(file, src, consts, c.alternate, given(states, src, c.test, false), info);
  }
  if (c.type === 'LogicalExpression' && c.operator === '&&')
    return visitChild(file, src, consts, c.right, given(states, src, c.left, true), info);
  walk(c, (n) => {
    if (n.type === 'JSXElement') {
      contrastVisit(file, src, consts, n, states, info);
      return false;
    }
  });
}

/** A sibling drawn behind later content (photo, gradient, camera, moving pill). */
function isBackdropLayer(el, src) {
  const tag = tagName(el);
  const open = src.slice(el.openingElement.start, el.openingElement.end);
  const full = /absoluteFill|inset-0|inset: 0/.test(open) || (/absolute/.test(open) && /w-full|width="100%"|h-full/.test(open));
  if (/^(CameraView|Camera)$/.test(tag)) return true;
  if (/^(Image|Svg|LinearGradient|ImageBackground|BlurView)$/.test(tag)) return full && !el.children.some((x) => x.type === 'JSXText' && x.value.trim());
  const kids = el.children.filter((x) => !(x.type === 'JSXText' && !x.value.trim()));
  if (/View$/.test(tag) && /absolute/.test(open) && !kids.length && /bg-|backgroundColor/.test(open)) return /bg-primary|backgroundColor/.test(open) || full;
  if (/View$/.test(tag) && full && kids.length && kids.every((x) => x.type === 'JSXElement' && /^(Svg|Image|LinearGradient)$/.test(tagName(x)))) return true;
  return false;
}
const afterLayer = (child, states, src) => {
  let c = child.type === 'JSXExpressionContainer' ? child.expression : child;
  let test = null;
  if (c.type === 'LogicalExpression') [test, c] = [c.left, c.right];
  else if (c.type === 'ConditionalExpression') [test, c] = [c.test, c.consequent];
  const layers = c.type === 'JSXFragment' ? c.children.filter((x) => x.type === 'JSXElement') : [c];
  if (!layers.some((x) => x.type === 'JSXElement' && isBackdropLayer(x, src))) return states;
  if (!test) return states.map((s) => ({ ...s, unknownBg: true }));
  return [...given(states, src, test, true).map((s) => ({ ...s, unknownBg: true })), ...given(states, src, test, false)];
};

function contrastVisit(file, src, consts, node, states, parentTag) {
  if (!node) return;
  if (node.type !== 'JSXElement') {
    walk(node, (n) => {
      if (n.type === 'JSXElement') {
        contrastVisit(file, src, consts, n, states, parentTag);
        return false;
      }
    });
    return;
  }
  const el = node;
  const tag = tagName(el);
  const cnAttr = attr(el, 'className') || null;
  let vs = cnAttr ? variants(attrExpr(cnAttr), src, consts) : one();
  if (tag === 'Button') {
    BUTTONS = BUTTONS || buttonVariantClasses();
    const ve = attrExpr(attr(el, 'variant'));
    const names = !ve
      ? one('default')
      : variants(ve, src, consts);
    const base = names.map((n) => ({ ...n, cls: BUTTONS[n.cls.trim()] || '' }));
    vs = combine(base, vs);
    const tc = attr(el, 'textClassName');
    if (tc) vs = combine(vs, variants(attrExpr(tc), src, consts));
  }
  const styleExpr = attrExpr(attr(el, 'style'));
  const styleProps = {};
  const readStyle = (o) => {
    if (!o) return;
    if (o.type === 'ArrayExpression') return o.elements.forEach(readStyle);
    if (o.type === 'Identifier' && consts.has(o.name)) return readStyle(consts.get(o.name));
    if (o.type === 'ArrowFunctionExpression') return readStyle(o.body);
    if (o.type === 'ObjectExpression')
      for (const p of o.properties) if (p.type === 'ObjectProperty') styleProps[p.key.name || p.key.value] = p.value;
  };
  readStyle(styleExpr);

  const next = [];
  for (const st of states) {
    for (const v of vs) {
      if (!compatible(st.conds, v.conds)) continue;
      const s = { ...st, bg: { ...st.bg }, fg: { ...st.fg }, conds: { ...st.conds, ...v.conds } };
      if (Object.entries(v.conds).some(([k, val]) => val && /disabled|isSubmitting|submitting|loading/i.test(k)))
        s.disabled = true;
      for (const mode of MODES) {
        const list = activeClasses(v.cls, mode);
        if (list.some((c) => c === 'opacity-0' || c === 'hidden')) s.disabled = true;
        const bg = lastColor(list, 'bg-', 'bg', mode);
        if (bg) s.bg[mode] = C.blend(bg, s.bg[mode]);
        const inlineBg = colorFromExpr(styleProps.backgroundColor, mode, src, consts)[0];
        if (inlineBg) s.bg[mode] = C.blend(inlineBg.color, s.bg[mode]);
        else if (styleProps.backgroundColor) s.unknownBg = true;
        if (bg && bg.a > 0.9) s.unknownBg = false;
        const fg = lastColor(list, 'text-', 'text', mode);
        if (fg) s.fg[mode] = fg;
        const inlineFg = colorFromExpr(styleProps.color, mode, src, consts)[0];
        if (inlineFg) s.fg[mode] = inlineFg.color;
        else if (styleProps.color) s.fg[mode] = 'unknown';
        const f = fontInfo(list);
        if (f.size) s.size = f.size;
        if (f.bold != null) s.bold = f.bold;
      }
      next.push(s);
      if (next.length > 64) break;
    }
  }
  let childStates = next.length ? next : states;

  // gradients: check against each stop
  if (/LinearGradient$/.test(tag)) {
    const cols = attrExpr(attr(el, 'colors'));
    const stops =
      cols && cols.type === 'ArrayExpression'
        ? cols.elements.map((x) => (x && x.type === 'StringLiteral' ? C.parseColor(x.value) : null))
        : [];
    if (stops.length && stops.every(Boolean)) {
      childStates = childStates.flatMap((s) =>
        stops.map((c) => ({ ...s, bg: { light: C.blend(c, s.bg.light), dark: C.blend(c, s.bg.dark) } }))
      );
    } else childStates = childStates.map((s) => ({ ...s, unknownBg: true }));
  }
  if (/ImageBackground|BlurView|CameraView/.test(tag)) childStates = childStates.map((s) => ({ ...s, unknownBg: true }));

  const isInput = INPUT_TAGS.test(tag);
  const textChildren = el.children.filter(
    (c) =>
      (c.type === 'JSXText' && c.value.trim()) ||
      (c.type === 'JSXExpressionContainer' &&
        ['StringLiteral', 'TemplateLiteral', 'Identifier', 'MemberExpression', 'CallExpression'].includes(c.expression.type) &&
        (TEXT_TAGS.test(tag) || tag === 'Button'))
  );
  const hasOwnText = textChildren.length > 0;
  const check = (fgOf, bgOf, need, kind, label) => {
    const worst = {};
    for (const s of childStates) {
      if (s.disabled || s.unknownBg) continue;
      for (const mode of MODES) {
        const fg = fgOf(s, mode);
        if (!fg || fg === 'unknown' || fg.a === 0) continue;
        const bg = bgOf(s, mode);
        const r = C.ratio(fg, bg);
        const min = typeof need === 'function' ? need(s) : need;
        // White / on-brand ink that comes out invisible means the real surface is
        // painted by a parent in another file (or a photo): the runtime check covers it.
        const f = C.toHex(fg);
        const onFill = f === '#FFFFFF' || f === C.toHex(C.vars[mode]['primary-foreground']);
        if (onFill && r < 1.5) {
          unverified.add(`${file}:${el.start}:${mode}`);
          continue;
        }
        if (r + 0.005 < min && (!worst[mode] || r < worst[mode].r))
          worst[mode] = { r, min, fg: C.toHex(C.blend(fg, bg)), bg: C.toHex(bg) };
      }
    }
    for (const mode of Object.keys(worst)) {
      const w = worst[mode];
      add(
        'contrast',
        file,
        el,
        kind,
        `${label} is hard to read in ${mode} mode: ${w.fg} on ${w.bg} is ${w.r.toFixed(1)}:1 (needs ${w.min}:1).`,
        { mode, ratio: +w.r.toFixed(2), need: w.min, fg: w.fg, bg: w.bg }
      );
    }
  };
  const large = (s) => (s.size >= 24 || (s.size >= 18.66 && s.bold) ? 3 : 4.5);

  if (hasOwnText && !isInput) {
    const raw = el.children.map((c) => (c.type === 'JSXText' ? c.value.trim() : '')).join(' ').trim();
    const label = raw
      ? `The text "${raw.replace(/\s+/g, ' ').slice(0, 40)}"`
      : `The text from {${src.slice(textChildren[0].start, textChildren[textChildren.length - 1].end).replace(/[{}\s]+/g, ' ').trim().slice(0, 40)}}`;
    // emoji-only text carries its own colour
    const glyph = !raw && /(emoji|\.icon)\b/i.test(label);
    if (!glyph && (!raw || /[A-Za-z0-9]/.test(raw))) check((s, m) => s.fg[m] || C.vars[m].foreground, (s, m) => s.bg[m], large, 'text', label);
  }
  if (isInput) {
    const ph = attr(el, 'placeholder');
    const phColor = attrExpr(attr(el, 'placeholderTextColor'));
    const phClass = vs[0].cls;
    if (ph) {
      check(
        (s, m) => {
          const fromProp = colorFromExpr(phColor, m, src, consts)[0];
          if (fromProp) return fromProp.color;
          return lastColor(activeClasses(phClass, m), 'placeholder:text-', 'text', m);
        },
        (s, m) => s.bg[m],
        4.5,
        'placeholder',
        'The placeholder text in a text field'
      );
    }
  }
  // meaningful icons: only those that are the sole content of a button
  if (parentTag && PRESSABLE.test(parentTag.tag) && !parentTag.hasText && !TEXT_TAGS.test(tag) && !el.children.length) {
    const colorAttr = attr(el, 'color');
    if (colorAttr || cnAttr) {
      check(
        (s, m) => {
          const fromProp = colorFromExpr(attrExpr(colorAttr), m, src, consts)[0];
          return fromProp ? fromProp.color : cnAttr ? s.fg[m] : null;
        },
        (s, m) => s.bg[m],
        3,
        'icon',
        `The ${tag} button icon`
      );
    }
  }

  const info = PRESSABLE.test(tag) ? { tag, hasText: containsText(el) } : /^(View|Animated\.View)$/.test(tag) ? parentTag : { tag };
  // Text colour does not inherit through Views in React Native.
  let passed = /^(View|Animated\.View|Pressable|TouchableOpacity|ScrollView)$/.test(tag)
    ? childStates.map((s) => ({ ...s, fg: { light: null, dark: null } }))
    : childStates;
  for (const c of el.children) {
    visitChild(file, src, consts, c, passed, info);
    passed = afterLayer(c, passed, src);
  }
  // JSX passed through props (renderItem, ListHeaderComponent, icons...)
  for (const a of el.openingElement.attributes) {
    if (a.value && a.value.type === 'JSXExpressionContainer') {
      const base = a.name?.name === 'children' ? passed : [canvas()];
      walk(a.value.expression, (n) => {
        if (n.type === 'JSXElement') {
          contrastVisit(file, src, consts, n, a.name?.name && /render|Component/.test(a.name.name) ? passed : base, null);
          return false;
        }
      });
    }
  }
}

// ---------------------------------------------------------------- per file

const SELECTED_HINT = /\b(isActive|isSelected|selected|active|isChecked|checked)\b|\b\w*(Tab|Filter|Type|Mode|Status|Category|Option|Method)\w*\s*===/;

function auditFile(file) {
  const ast = parse(file);
  const src = fs.readFileSync(file, 'utf8');
  const consts = new Map();
  walk(ast, (n) => {
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init) {
      let init = n.init;
      while (init.type === 'TSAsExpression') init = init.expression;
      if (init.type === 'ObjectExpression') consts.set(n.id.name, init);
      if (/StringLiteral|TemplateLiteral|ObjectExpression|CallExpression|ConditionalExpression/.test(n.init.type))
        consts.set(n.id.name, n.init);
    }
  });

  const roots = [];
  walk(ast, (n) => {
    if (n.type === 'JSXElement') {
      roots.push(n);
      return false;
    }
  });
  for (const r of roots) contrastVisit(file, src, consts, r, [canvas()], null);

  walk(ast, (el, parent) => {
    if (el.type !== 'JSXElement') return;
    const tag = tagName(el);
    const isPress = PRESSABLE.test(tag);
    const hasPress = attr(el, 'onPress') || attr(el, 'onLongPress') || attr(el, 'onPressIn') || hasSpread(el);
    const asChild = parent && parent.type === 'JSXElement' && attr(parent, 'asChild');
    const hidden = attrIsFalse(el, 'accessible');
    const labelled = attr(el, 'accessibilityLabel') || attr(el, 'aria-label') || attr(el, 'accessibilityLabelledBy');
    const allowFS = attr(el, 'allowFontScaling');
    if (allowFS && literal(attrExpr(allowFS)) === false)
      add('a11y', file, el, 'fontscaling', `Text ignores the user's larger-text setting (${tag}).`);

    if (isPress && (hasPress || asChild)) {
      const nestsControls = (() => {
        let found = false;
        walk(el, (n) => {
          if (n !== el && n.type === 'JSXElement') {
            const t = tagName(n);
            if (PRESSABLE.test(t) || INPUT_TAGS.test(t) || /^(Button|Switch|IconButton|ScrollView|FlatList)$/.test(t))
              found = true;
          }
        });
        return found;
      })();
      const handler = attrExpr(attr(el, 'onPress'));
      const handlerSrc = handler ? src.slice(handler.start, handler.end) : '';
      const cnText = attr(el, 'className') ? src.slice(attr(el, 'className').start, attr(el, 'className').end) : '';
      // a handler that does nothing but stop the tap from reaching the backdrop
      const swallow = /^\(?\w*[^)]*\)?\s*=>\s*(\{\s*)?\w+\??\.stopPropagation(\?\.)?\(\)\s*;?\s*\}?$/.test(handlerSrc) || /^\(\w*\)\s*=>\s*(\{\s*\}|null|undefined)$/.test(handlerSrc);
      const backdrop = /inset-0|absoluteFill|bg-black\/|bg-overlay/.test(cnText + (attr(el, 'style') ? src.slice(attr(el, 'style').start, attr(el, 'style').end) : ''));
      const isWrapper = nestsControls || swallow;

      if (!hidden) {
        if (isWrapper && (swallow || backdrop)) {
          add('a11y', file, el, 'grouping', `A background/overlay wrapper swallows the controls inside it, so VoiceOver cannot reach them one by one.`);
        } else {
          if (!attr(el, 'accessibilityRole') && !attr(el, 'role') && !hasSpread(el))
            add('a11y', file, el, 'role', `${describe(el)} is not announced as a button by screen readers.`);
          if (!labelled && !containsText(el) && !hasSpread(el))
            add('a11y', file, el, 'name', `${describe(el)} has no spoken name, so a blind user cannot tell what it does.`);
          // "highlighted when chosen": one branch of a class ternary paints a brand/solid fill or border
          const cn = attrExpr(attr(el, 'className'));
          let chosenTest = null;
          if (cn)
            walk(cn, (n) => {
              if (chosenTest) return;
              const test = n.type === 'ConditionalExpression' ? n.test : n.type === 'LogicalExpression' && n.operator === '&&' ? n.left : null;
              if (!test) return;
              const t = src.slice(test.start, test.end);
              if (/disabled|loading|submitting|isDark|Platform|error|Boolean\(error|<=|>=|\blength\b|Open\b|visible/i.test(t)) return;
              const branches = n.type === 'ConditionalExpression' ? [n.consequent, n.alternate] : [n.right];
              const fills = branches.map((b) => /(?:border|bg)-(?:primary|success|info|navy|foreground|accent|secondary)(?![\w-]*\/)|border-primary\b/.test(src.slice(b.start, b.end)));
              if (fills.some(Boolean) && !(fills.length === 2 && fills[0] && fills[1])) chosenTest = t;
            });
          if (chosenTest && !attr(el, 'accessibilityState') && !hasSpread(el))
            add('a11y', file, el, 'state', `${describe(el)} shows a selected state visually but does not tell screen readers.`);
        }
      }

      // touch target
      if (!(hidden && (backdrop || swallow)) && !swallow && !backdrop) {
        const ctx = { src, consts };
        const [w, h] = measure(el, ctx);
        const slop = hitSlopOf(el, consts);
        const iconOnly = !containsText(el);
        const explicit = /(^|[\s"'`])(w|h|size)-(\d|\[)/.test(cnText);
        const smallH = h != null && h + slop.y < 43.5 && (!ctx.unknown || /\bh-(\d|\[)|size-/.test(cnText));
        const smallW = w != null && w + slop.x < 43.5 && (iconOnly || explicit) && (!ctx.unknown || /\bw-(\d|\[)|size-/.test(cnText));
        if (smallH || smallW) {
          const W = w == null ? 'flexible' : Math.round(w + slop.x);
          const H = h == null ? 'flexible' : Math.round(h + slop.y);
          add('touch', file, el, 'target', `${describe(el)} is too small to tap reliably: about ${W}×${H}pt (needs 44×44pt).`, {
            w: w == null ? null : Math.round(w), h: h == null ? null : Math.round(h), smallW, smallH, iconOnly,
          });
        }
      }
    }

    // Our own components/forms/TextInput names itself from `label` / `placeholder`.
    const ownInput = tag === 'TextInput' && !importsFromRN(ast, 'TextInput') && (attr(el, 'label') || attr(el, 'placeholder'));
    if (INPUT_TAGS.test(tag) && !labelled && !hasSpread(el) && !ownInput)
      add('a11y', file, el, 'input', `A text field${literal(attrExpr(attr(el, 'placeholder'))) ? ` ("${literal(attrExpr(attr(el, 'placeholder')))}")` : ''} has no spoken name once the user starts typing.`);
    if (tag === 'Switch' && !labelled && !hidden && !hasSpread(el))
      add('a11y', file, el, 'switch', `An on/off switch has no spoken name.`);
    if (/^(Image|ExpoImage|Animated\.Image|RNImage)$/.test(tag) && !labelled && !attr(el, 'accessible') && !attr(el, 'alt') && !hasSpread(el))
      add('a11y', file, el, 'image', `A picture has no description and is not marked as decorative.`);
    if (tag === 'Modal' && /from\s+['"]react-native['"]/.test(src) && !attr(el, 'onRequestClose') && !hasSpread(el) && importsFromRN(ast, 'Modal'))
      add('a11y', file, el, 'modal', `A pop-up cannot be dismissed with the Android back button or the accessibility "escape" gesture.`);
  });
}

function importsFromRN(ast, name) {
  return ast.program.body.some(
    (s) => s.type === 'ImportDeclaration' && s.source.value === 'react-native' && s.specifiers.some((x) => x.local.name === name)
  );
}

// ---------------------------------------------------------------- screens
const resolveImport = (from, spec) => {
  let base;
  if (spec.startsWith('@/')) base = path.join(ROOT, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  const tries = [base, ...['.tsx', '.ts', '.jsx', '.js', '.ios.tsx'].map((e) => base + e), ...['index.tsx', 'index.ts', 'index.jsx', 'index.js'].map((i) => path.join(base, i))];
  return tries.find((p) => /\.(t|j)sx?$/.test(p) && fs.existsSync(p) && fs.statSync(p).isFile()) || null;
};
/** Follow barrel files so that importing one name does not pull in everything. */
const throughBarrel = (file, names, seen = new Set()) => {
  if (!/index\.(t|j)sx?$/.test(file) || file.includes(`${path.sep}app${path.sep}`) || !names || seen.has(file)) return [file];
  seen.add(file);
  const out = [];
  for (const s of parse(file).program.body) {
    if (!s.source) continue;
    const target = resolveImport(file, s.source.value);
    if (!target) continue;
    if (s.type === 'ExportAllDeclaration') {
      const exported = fs.readFileSync(target, 'utf8');
      const hit = names.filter((n) => new RegExp(`export\\s+(default\\s+)?(const|function|class|let)\\s+${n}\\b`).test(exported));
      if (hit.length) out.push(...throughBarrel(target, hit, seen));
    } else {
      const hit = (s.specifiers || []).filter((x) => names.includes(x.exported?.name)).map((x) => x.local.name);
      if (hit.length) out.push(...throughBarrel(target, hit, seen));
    }
  }
  return out.length ? out : [file];
};
const importsOf = (file) => {
  const out = [];
  walk(parse(file), (n) => {
    if ((n.type === 'ImportDeclaration' || n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source) {
      if (n.importKind === 'type') return;
      const t = resolveImport(file, n.source.value);
      if (!t) return;
      const names =
        n.type === 'ImportDeclaration' && n.specifiers.every((s) => s.type === 'ImportSpecifier')
          ? n.specifiers.map((s) => s.imported.name)
          : null;
      out.push(...throughBarrel(t, names));
    }
    if (n.type === 'CallExpression' && (n.callee.type === 'Import' || n.callee.name === 'require') && n.arguments[0]?.type === 'StringLiteral') {
      const t = resolveImport(file, n.arguments[0].value);
      if (t) out.push(t);
    }
  });
  return out;
};
const screenFiles = files.filter((f) => rel(f).startsWith('app' + path.sep) && /\.(t|j)sx$/.test(f) && !/\+html/.test(f));
const usedBy = new Map(); // file -> Set(screen)
for (const screen of screenFiles) {
  const seen = new Set();
  const stack = [screen];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!usedBy.has(rel(f))) usedBy.set(rel(f), new Set());
    usedBy.get(rel(f)).add(rel(screen));
    // layouts are listed on their own; do not walk from a screen into another route
    for (const d of importsOf(f)) if (!rel(d).startsWith('app' + path.sep) || d === screen) stack.push(d);
  }
}

// ---------------------------------------------------------------- run
for (const f of files) if (/\.(t|j)sx$/.test(f)) auditFile(f);
const seenKey = new Set();
issues = issues.filter((i) => {
  const k = `${i.check}|${i.file}|${i.start}|${i.kind}|${i.mode || ''}`;
  if (seenKey.has(k)) return false;
  seenKey.add(k);
  return true;
});

const screenName = (s) => {
  const p = s.replace(/^app\//, '').replace(/\.(t|j)sx$/, '').replace(/\((\w+)\)\//g, '$1 › ').replace(/\/index$/, '').replace(/\//g, ' › ');
  return p === '_layout' ? 'App shell (every screen)' : p.replace(/_layout$/, 'section layout');
};
const groups = new Map();
for (const i of issues) {
  const users = [...(usedBy.get(i.file) || [])];
  const key =
    users.length === 0 ? 'Components not reached from any screen' : users.length === 1 ? screenName(users[0]) : 'Shared components (used by several screens)';
  i.group = key;
  i.screens = users.length;
}
for (const i of issues) {
  if (!groups.has(i.group)) groups.set(i.group, []);
  groups.get(i.group).push(i);
}

const totals = { contrast: 0, touch: 0, a11y: 0 };
for (const i of issues) totals[i.check]++;
const summary = {
  screens: screenFiles.length,
  files: files.filter((f) => /\.(t|j)sx$/.test(f)).length,
  totals,
  notVerifiableFromSource: unverified.size,
  screensWithIssues: screenFiles.filter((s) => issues.some((i) => (usedBy.get(i.file) || new Set()).has(rel(s)))).length,
};
if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify({ summary, issues, screens: screenFiles.map(rel) }, null, 1));

if (arg('--report')) {
  const TITLE = { contrast: 'Contrast', touch: 'Touch target', a11y: 'Accessibility' };
  const lines = [];
  const order = [...screenFiles.map((s) => screenName(rel(s))), 'Shared components (used by several screens)', 'Components not reached from any screen'];
  for (const g of [...new Set(order)]) {
    const list = groups.get(g) || [];
    lines.push(`### ${g}`, '');
    if (!list.length) {
      lines.push('No issues of its own.', '');
      continue;
    }
    list.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    for (const i of list) lines.push(`- **${TITLE[i.check]}:** ${i.message} (${i.file}:${i.line}${i.screens > 1 ? `, on ${i.screens} screens` : ''})`);
    lines.push('');
  }
  fs.writeFileSync(arg('--report'), lines.join('\n'));
}

console.log(JSON.stringify(summary));
const byKind = {};
for (const i of issues) byKind[`${i.check}:${i.kind}`] = (byKind[`${i.check}:${i.kind}`] || 0) + 1;
console.log(JSON.stringify(byKind));
