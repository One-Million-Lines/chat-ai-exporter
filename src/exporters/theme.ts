import type { ThemeName } from '../core/options';

export interface ThemePalette {
  bg: string;
  fg: string;
  muted: string;
  border: string;
  codeBg: string;
  codeFg: string;
  quoteBar: string;
  link: string;
  userBg: string;
  assistantBg: string;
  accent: string;
}

export const THEMES: Record<ThemeName, ThemePalette> = {
  light: {
    bg: '#ffffff',
    fg: '#1f2328',
    muted: '#656d76',
    border: '#d0d7de',
    codeBg: '#f6f8fa',
    codeFg: '#1f2328',
    quoteBar: '#d0d7de',
    link: '#0969da',
    userBg: '#f0f4ff',
    assistantBg: '#f6f8fa',
    accent: '#10a37f',
  },
  dark: {
    bg: '#0d1117',
    fg: '#e6edf3',
    muted: '#8b949e',
    border: '#30363d',
    codeBg: '#161b22',
    codeFg: '#e6edf3',
    quoteBar: '#30363d',
    link: '#58a6ff',
    userBg: '#161b22',
    assistantBg: '#0d1117',
    accent: '#2ea043',
  },
  minimal: {
    bg: '#ffffff',
    fg: '#111111',
    muted: '#666666',
    border: '#e5e5e5',
    codeBg: '#f5f5f5',
    codeFg: '#111111',
    quoteBar: '#cccccc',
    link: '#0060df',
    userBg: '#ffffff',
    assistantBg: '#ffffff',
    accent: '#111111',
  },
  business: {
    bg: '#ffffff',
    fg: '#1a2b3c',
    muted: '#5a6b7c',
    border: '#c8d3de',
    codeBg: '#eef2f6',
    codeFg: '#1a2b3c',
    quoteBar: '#2f5d8a',
    link: '#1b4f8a',
    userBg: '#eef4fb',
    assistantBg: '#f7fafc',
    accent: '#1b4f8a',
  },
};

export function themeCss(name: ThemeName, fontFamily: string, fontScale: number): string {
  const t = THEMES[name];
  const base = Math.round(16 * fontScale);
  return `
:root { color-scheme: ${name === 'dark' ? 'dark' : 'light'}; }
* { box-sizing: border-box; }
body {
  margin: 0; padding: 2rem;
  background: ${t.bg}; color: ${t.fg};
  font-family: ${fontFamily}, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
  font-size: ${base}px; line-height: 1.6;
}
.container { max-width: 820px; margin: 0 auto; }
h1.doc-title { font-size: 1.8em; margin: 0 0 .4em; }
.meta { color: ${t.muted}; font-size: .85em; margin-bottom: 1.5rem; border-bottom: 1px solid ${t.border}; padding-bottom: 1rem; }
.meta div { margin: .1rem 0; }
.msg { padding: 1rem 1.2rem; margin: 0 0 1rem; border: 1px solid ${t.border}; border-radius: 10px; }
.msg.user { background: ${t.userBg}; }
.msg.assistant { background: ${t.assistantBg}; }
.msg .role { font-weight: 600; margin-bottom: .5rem; color: ${t.accent}; }
.msg .role small { color: ${t.muted}; font-weight: 400; margin-left: .4rem; }
.msg p { margin: .5em 0; }
a { color: ${t.link}; }
pre { background: ${t.codeBg}; color: ${t.codeFg}; padding: .9rem 1rem; border-radius: 8px; overflow-x: auto; border: 1px solid ${t.border}; }
code { font-family: "SFMono-Regular", ui-monospace, Consolas, "Liberation Mono", monospace; font-size: .9em; }
p code, li code, td code { background: ${t.codeBg}; padding: .1em .3em; border-radius: 4px; }
blockquote { margin: .6em 0; padding: .2em 1em; border-left: 3px solid ${t.quoteBar}; color: ${t.muted}; }
table { border-collapse: collapse; width: 100%; margin: .8em 0; display: block; overflow-x: auto; }
th, td { border: 1px solid ${t.border}; padding: .4em .6em; text-align: left; }
th { background: ${t.codeBg}; }
img { max-width: 100%; height: auto; border-radius: 6px; }
hr { border: none; border-top: 1px solid ${t.border}; margin: 1rem 0; }
.math { font-style: italic; }
details { margin: .6em 0; }
summary { cursor: pointer; color: ${t.muted}; }
.citation { font-size: .9em; color: ${t.muted}; }
@media print { body { padding: 0; } .msg { break-inside: avoid; } }
`.trim();
}
