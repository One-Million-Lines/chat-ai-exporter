// Vite plugin: resolves `virtual:enabled-adapters` to a module that imports
// only the adapters enabled by the active product config. This gives real
// tree-shaking so a dedicated build contains no other provider's adapter code.

const CLASS_ADAPTERS = {
  chatgpt: ['ChatGptAdapter', '@/adapters/chatgpt'],
  claude: ['ClaudeAdapter', '@/adapters/claude'],
  gemini: ['GeminiAdapter', '@/adapters/gemini'],
};

const INSTANCE_ADAPTERS = {
  perplexity: ['perplexityAdapter', '@/adapters/others'],
  copilot: ['copilotAdapter', '@/adapters/others'],
  grok: ['grokAdapter', '@/adapters/others'],
  deepseek: ['deepseekAdapter', '@/adapters/others'],
};

function generate(ids) {
  const imports = [];
  const items = [];
  for (const id of ids) {
    if (CLASS_ADAPTERS[id]) {
      const [name, mod] = CLASS_ADAPTERS[id];
      imports.push(`import { ${name} } from '${mod}';`);
      items.push(`new ${name}()`);
    } else if (INSTANCE_ADAPTERS[id]) {
      const [name, mod] = INSTANCE_ADAPTERS[id];
      imports.push(`import { ${name} } from '${mod}';`);
      items.push(name);
    }
  }
  return `${imports.join('\n')}\nexport const enabledAdapters = [${items.join(', ')}];\n`;
}

export function enabledAdaptersPlugin(ids) {
  const V = 'virtual:enabled-adapters';
  const RESOLVED = '\0' + V;
  return {
    name: 'saveaichat-enabled-adapters',
    resolveId(id) {
      if (id === V) return RESOLVED;
      return null;
    },
    load(id) {
      if (id === RESOLVED) return generate(ids);
      return null;
    },
  };
}
