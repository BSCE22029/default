(function (root) {
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function parseColor(s) {
    if (typeof s !== 'string') return null;
    s = s.trim().toLowerCase();
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
    }
    m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,\/]+[\d.]+%?)?\s*\)$/.exec(s);
    if (m) {
      var r = +m[1], g = +m[2], b = +m[3];
      if (r > 255 || g > 255 || b > 255) return null;
      return { r: r, g: g, b: b };
    }
    m = /^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,\/]+[\d.]+%?)?\s*\)$/.exec(s);
    if (m) return hslToRgb(+m[1], clamp(+m[2], 0, 100), clamp(+m[3], 0, 100));
    return null;
  }
  function toHex(c) {
    return '#' + [c.r, c.g, c.b].map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('').toUpperCase();
  }
  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0, s = 0, l = (max + min) / 2;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
  }
  function formats(c) {
    var hsl = rgbToHsl(c);
    return {
      hex: toHex(c),
      rgb: 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')',
      hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)'
    };
  }
  function luminance(c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    var l1 = luminance(a), l2 = luminance(b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }
  function wcag(ratio) {
    return { aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5 };
  }
  function mix(a, b, t) {
    return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) };
  }
  // 9 steps from light (50) to dark (900) around the base color.
  function shades(c) {
    var white = { r: 255, g: 255, b: 255 }, black = { r: 0, g: 0, b: 0 };
    var out = [];
    [0.9, 0.75, 0.55, 0.3].forEach(function (t) { out.push(mix(c, white, t)); });
    out.push(c);
    [0.2, 0.4, 0.6, 0.8].forEach(function (t) { out.push(mix(c, black, t)); });
    return out;
  }
  function textOn(c) { return contrast(c, { r: 0, g: 0, b: 0 }) >= contrast(c, { r: 255, g: 255, b: 255 }) ? '#000000' : '#FFFFFF'; }
  function pushHistory(list, hex, max) {
    hex = hex.toUpperCase();
    var out = [hex].concat(list.filter(function (x) { return x !== hex; }));
    return out.slice(0, max || 24);
  }
  var api = { parseColor: parseColor, toHex: toHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb, formats: formats, luminance: luminance, contrast: contrast, wcag: wcag, mix: mix, shades: shades, textOn: textOn, pushHistory: pushHistory };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PC = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
