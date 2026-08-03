import type { ProviderId } from '../core/schema';

export interface ProviderHostInfo {
  id: ProviderId;
  label: string;
  /** Content-script match patterns / host permissions for this provider. */
  matches: string[];
  /** Marketing/host display string. */
  host: string;
  /** Release readiness: only 'supported' providers ship in the universal build. */
  status: 'supported' | 'degraded';
}

export const PROVIDER_HOSTS: Record<Exclude<ProviderId, 'generic'>, ProviderHostInfo> = {
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    matches: ['https://chatgpt.com/*', 'https://chat.openai.com/*'],
    host: 'chatgpt.com',
    status: 'supported',
  },
  claude: {
    id: 'claude',
    label: 'Claude',
    matches: ['https://claude.ai/*'],
    host: 'claude.ai',
    status: 'supported',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    matches: ['https://gemini.google.com/*'],
    host: 'gemini.google.com',
    status: 'supported',
  },
  perplexity: {
    id: 'perplexity',
    label: 'Perplexity',
    matches: ['https://www.perplexity.ai/*', 'https://perplexity.ai/*'],
    host: 'perplexity.ai',
    status: 'degraded',
  },
  copilot: {
    id: 'copilot',
    label: 'Microsoft Copilot',
    matches: ['https://copilot.microsoft.com/*'],
    host: 'copilot.microsoft.com',
    status: 'degraded',
  },
  grok: {
    id: 'grok',
    label: 'Grok',
    matches: ['https://grok.com/*'],
    host: 'grok.com',
    status: 'degraded',
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    matches: ['https://chat.deepseek.com/*'],
    host: 'chat.deepseek.com',
    status: 'degraded',
  },
};

export function matchesFor(ids: ProviderId[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const info = PROVIDER_HOSTS[id as Exclude<ProviderId, 'generic'>];
    if (info) out.push(...info.matches);
  }
  return out;
}
