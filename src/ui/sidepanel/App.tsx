import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { ProviderStatus, TabNavigatedMessage } from '../../core/messaging';
import {
  DEFAULT_OPTIONS,
  type ExportFormat,
  type ExportOptions,
  type SelectionMode,
  type ThemeName,
} from '../../core/options';
import type { ConversationExport } from '../../core/schema';
import {
  buildPreview,
  FORMATS,
  prepareForExport,
  runExport,
} from '../../exporters';
import { blockToPlain } from '../../exporters/types';
import { loadOptions, loadPresets, savePresets, saveOptions, type Preset } from '../../core/storage';
import { download, sha256Hex } from '../download';
import { ensureComplete, extract, getStatus } from '../tab-client';
import { t } from '../../core/i18n';
import { FEEDBACK_API_URL, REVIEW } from '../../config/review';
import { recordReviewUsage, shouldPromptForReview } from '../../shared/review';
import { ReviewPrompt } from './ReviewPrompt';

interface Receipt {
  filename: string;
  size: number;
  sha256: string;
  included: number;
  assets: number;
  warnings: number;
}

type Busy = null | 'detecting' | 'scanning' | 'extracting' | 'previewing' | 'exporting';
type FeedbackType = 'bug' | 'suggestion' | 'praise' | 'other';
const FEEDBACK_VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '0.4.0';

export function App() {
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ConversationExport | null>(null);
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_OPTIONS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Busy>('detecting');
  const [completeNote, setCompleteNote] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [reviewPromptOpen, setReviewPromptOpen] = useState(false);

  const productId = typeof __PRODUCT_ID__ !== 'undefined' ? __PRODUCT_ID__ : 'universal';
  const productShort = productShortName(productId);
  const version = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '0.4.0';

  useEffect(() => {
    document.title = productShort;
  }, [productShort]);

  const set = useCallback(<K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setOptions((o) => {
      const next = { ...o, [key]: value };
      void saveOptions(next);
      return next;
    });
    setReceipt(null);
  }, []);

  const setRedact = useCallback((key: keyof ExportOptions['redaction'], value: boolean) => {
    setOptions((o) => {
      const next = { ...o, redaction: { ...o.redaction, [key]: value } };
      void saveOptions(next);
      return next;
    });
  }, []);

  useEffect(() => {
    void (async () => {
      const [opts, ps] = await Promise.all([loadOptions(), loadPresets()]);
      setOptions(opts);
      setPresets(ps);
      await refresh(opts);
      setReviewPromptOpen(await shouldPromptForReview().catch(() => false));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async (opts?: ExportOptions) => {
    setBusy('detecting');
    setError(null);
    setReceipt(null);
    const { status: st, tabId: id, error: err } = await getStatus();
    setStatus(st);
    setTabId(id);
    if (err) setError(err);
    if (st?.detected && id != null) {
      await doExtract(id, opts ?? options);
    } else {
      setData(null);
      setBusy(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  // Auto-refresh when the user navigates to a different chat on the same SPA.
  // The service worker forwards tabs.onUpdated / tabs.onActivated URL changes.
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNavigatedUrl = useRef<string>('');

  useEffect(() => {
    const listener = (msg: unknown) => {
      const m = msg as TabNavigatedMessage;
      if (m?.type !== 'TAB_NAVIGATED') return;
      if (m.url === lastNavigatedUrl.current) return; // same URL, no-op
      lastNavigatedUrl.current = m.url;
      // Clear stale data immediately so the panel shows "Detecting…"
      // rather than the previous chat's content.
      setData(null);
      setError(null);
      setReceipt(null);
      setPreviewHtml(null);
      setCompleteNote(null);
      setBusy('detecting');
      // Debounce: SPAs fire several pushState events during a page load.
      if (refreshTimerRef.current != null) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => void refresh(), 600);
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
      if (refreshTimerRef.current != null) clearTimeout(refreshTimerRef.current);
    };
  }, [refresh]);

  const doExtract = useCallback(async (id: number, opts: ExportOptions) => {
    setBusy('extracting');
    try {
      const d = await extract(id, opts.includeReasoning, opts.includeToolOutput);
      setData(d);
      setSelected(new Set(d.messages.map((m) => m.id)));
      if (d.warnings.some((w) => w.level === 'error')) {
        setError(d.warnings.find((w) => w.level === 'error')!.message);
      }
    } catch (e: any) {
      setError(e?.message ?? t('extractionFailed'));
      setData(null);
    } finally {
      setBusy(null);
    }
  }, []);

  const onLoadFull = useCallback(async () => {
    if (tabId == null) return;
    setBusy('scanning');
    setCompleteNote(null);
    try {
      const res = await ensureComplete(tabId);
      setCompleteNote(
        res.complete
          ? t('fullConversationLoaded', String(res.loadedMessages))
          : res.note ?? t('couldNotConfirmCompleteness'),
      );
      await doExtract(tabId, options);
    } catch (e: any) {
      setError(e?.message ?? t('scanFailed'));
      setBusy(null);
    }
  }, [tabId, options, doExtract]);

  const effectiveOptions = useMemo<ExportOptions>(
    () => ({ ...options, selectedIds: [...selected] }),
    [options, selected],
  );

  const selectedCount = useMemo(() => {
    if (!data) return 0;
    return prepareForExport(data, effectiveOptions).messages.length;
  }, [data, effectiveOptions]);

  const assetCounts = useMemo(() => {
    const counts = { images: 0, files: 0, missing: 0 };
    if (!data) return counts;
    for (const a of data.assets) {
      if (a.missing) counts.missing++;
      if (a.kind === 'image') counts.images++;
      else counts.files++;
    }
    return counts;
  }, [data]);

  const activeFormat = useMemo(() => FORMATS.find((f) => f.id === options.format), [options.format]);

  const onPreview = useCallback(async () => {
    if (!data) return;
    setBusy('previewing');
    try {
      setPreviewHtml(buildPreview(data, effectiveOptions));
    } finally {
      setBusy(null);
    }
  }, [data, effectiveOptions]);

  const onExport = useCallback(async () => {
    if (!data) return;
    setBusy('exporting');
    setError(null);
    try {
      const result = await runExport(data, effectiveOptions);
      const hash = await sha256Hex(result.blob);
      await download(result);
      const prepared = prepareForExport(data, effectiveOptions);
      setReceipt({
        filename: result.filename,
        size: result.size,
        sha256: hash,
        included: prepared.messages.length,
        assets: prepared.assets.filter((a) => a.dataUrl).length,
        warnings: prepared.warnings.length,
      });
      try {
        await recordReviewUsage();
        setReviewPromptOpen(await shouldPromptForReview());
      } catch {
        /* export already succeeded; review tracking is best-effort local state */
      }
    } catch (e: any) {
      setError(e?.message ?? t('exportFailed'));
    } finally {
      setBusy(null);
    }
  }, [data, effectiveOptions]);

  const onSavePreset = useCallback(async () => {
    const name = prompt(t('presetNamePrompt'));
    if (!name) return;
    const next = [...presets.filter((p) => p.name !== name), { name, options }];
    setPresets(next);
    await savePresets(next);
  }, [presets, options]);

  const applyPreset = useCallback((p: Preset) => {
    setOptions(p.options);
    void saveOptions(p.options);
  }, []);

  /* ------------------------------ render ------------------------------ */

  const compat = status?.compatibility;

  return (
    <div class="app">
      <header class="hdr">
        <div class="brand">
          <Logo />
          <div>
            <div class="brand-name">{productShort}</div>
            <div class="brand-sub">{t('brandSubtitle')}</div>
          </div>
        </div>
        <button class="icon-btn" title={t('rescanPage')} onClick={() => refresh()} disabled={!!busy}>
          ⟳
        </button>
      </header>

      {status && (
        <div class={`chip chip-${compat}`}>
          <span class="dot" />
          {status.detected ? (
            <span>
              {status.providerLabel} · {compatibilityLabel(compat)}
            </span>
          ) : (
            <span>{t('noSupportedChatDetected')}</span>
          )}
        </div>
      )}

      {busy === 'detecting' && <div class="hint">{t('detectingConversation')}</div>}

      {error && <div class="alert">{error}</div>}

      {!status?.detected && busy !== 'detecting' && (
        <div class="empty">
          <p>{t('emptyOpenConversation')}</p>
          <p class="muted">
            {t('emptyReloadChatTab')}
          </p>
        </div>
      )}

      {status?.detected && (
        <>
          <section class="card">
            <div class="row between">
              <div>
                <div class="title-txt">{status.title || t('conversationFallback')}</div>
                <div class="muted small">
                  {data ? t('messagesDetected', String(data.messages.length)) : t('readingConversation')}
                </div>
                {data && (assetCounts.images > 0 || assetCounts.files > 0) && (
                  <div class="muted small">
                    {assetSummary(assetCounts)}
                  </div>
                )}
              </div>
              <button class="ghost" onClick={onLoadFull} disabled={busy === 'scanning'}>
                {busy === 'scanning' ? t('loading') : t('loadFullChat')}
              </button>
            </div>
            {completeNote && <div class="note">{completeNote}</div>}
          </section>

          <section class="card">
            <label class="lbl">{t('whatToExport')}</label>
            <Segmented
              value={options.selectionMode}
              onChange={(v) => set('selectionMode', v as SelectionMode)}
              options={[
                ['all', t('selectionEverything')],
                ['assistant-only', t('selectionAiOnly')],
                ['user-only', t('selectionYouOnly')],
                ['selected', t('selectionPick')],
              ]}
            />
            {options.selectionMode === 'selected' && data && (
              <MessagePicker
                data={data}
                selected={selected}
                onToggle={(id) =>
                  setSelected((s) => {
                    const n = new Set(s);
                    n.has(id) ? n.delete(id) : n.add(id);
                    return n;
                  })
                }
                onAll={() => setSelected(new Set(data.messages.map((m) => m.id)))}
                onNone={() => setSelected(new Set())}
                onInvert={() =>
                  setSelected((s) => new Set(data.messages.filter((m) => !s.has(m.id)).map((m) => m.id)))
                }
              />
            )}
            <div class="muted small">{t('selectedMessagesWillExport', String(selectedCount))}</div>
          </section>

          <section class="card">
            <label class="lbl">{t('format')}</label>
            <div class="formats">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  class={`fmt ${options.format === f.id ? 'active' : ''}`}
                  title={f.description}
                  onClick={() => set('format', f.id as ExportFormat)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {activeFormat && <div class="muted small asset-note">{activeFormat.assetNote}</div>}
          </section>

          <section class="card">
            <button class="link" onClick={() => setShowAdvanced((v) => !v)}>
              {showAdvanced ? '▾' : '▸'} {t('optionsAppearance')}
            </button>
            {showAdvanced && (
              <div class="adv">
                <Field label={t('theme')}>
                  <select value={options.theme} onChange={(e) => set('theme', (e.target as HTMLSelectElement).value as ThemeName)}>
                    <option value="light">{t('themeLight')}</option>
                    <option value="dark">{t('themeDark')}</option>
                    <option value="minimal">{t('themeMinimal')}</option>
                    <option value="business">{t('themeBusiness')}</option>
                  </select>
                </Field>
                <Field label={t('pageSize')}>
                  <select value={options.pageSize} onChange={(e) => set('pageSize', (e.target as HTMLSelectElement).value as any)}>
                    <option value="A4">{t('pageSizeA4')}</option>
                    <option value="Letter">{t('pageSizeLetter')}</option>
                    <option value="Legal">{t('pageSizeLegal')}</option>
                  </select>
                </Field>
                <Field label={t('orientation')}>
                  <select value={options.orientation} onChange={(e) => set('orientation', (e.target as HTMLSelectElement).value as any)}>
                    <option value="portrait">{t('portrait')}</option>
                    <option value="landscape">{t('landscape')}</option>
                  </select>
                </Field>
                <Field label={t('fontScale')}>
                  <input
                    type="range"
                    min="0.8"
                    max="1.4"
                    step="0.05"
                    value={String(options.fontScale)}
                    onInput={(e) => set('fontScale', Number((e.target as HTMLInputElement).value))}
                  />
                </Field>
                <Field label={t('filename')}>
                  <input
                    type="text"
                    value={options.filenameTemplate}
                    onInput={(e) => set('filenameTemplate', (e.target as HTMLInputElement).value)}
                  />
                </Field>
                <Field label={t('assets')}>
                  <select value={options.assetHandling} onChange={(e) => set('assetHandling', (e.target as HTMLSelectElement).value as any)}>
                    <option value="embed">{t('assetHandlingEmbed')}</option>
                    <option value="download">{t('assetHandlingDownload')}</option>
                    <option value="url-only">{t('assetHandlingUrlOnly')}</option>
                  </select>
                </Field>

                <div class="toggles">
                  {(
                    [
                      ['includeRoles', t('roles')],
                      ['includeTimestamps', t('timestamps')],
                      ['includeModelLabels', t('modelLabels')],
                      ['includeImages', t('images')],
                      ['includeCitations', t('citations')],
                      ['includeReasoning', t('reasoning')],
                      ['includeToolOutput', t('toolOutput')],
                      ['includeTitlePage', t('titlePage')],
                      ['includeSourceUrl', t('sourceUrl')],
                      ['tableOfContents', t('tableOfContents')],
                      ['pageBreakPerTurn', t('pageBreakPerTurn')],
                    ] as [keyof ExportOptions, string][]
                  ).map(([key, label]) => (
                    <Toggle
                      key={key as string}
                      label={label}
                      checked={Boolean(options[key])}
                      onChange={(v) => set(key, v as any)}
                    />
                  ))}
                </div>

                <label class="lbl">{t('redactLocally')}</label>
                <div class="toggles">
                  <Toggle label={t('emails')} checked={options.redaction.emails} onChange={(v) => setRedact('emails', v)} />
                  <Toggle label={t('phones')} checked={options.redaction.phones} onChange={(v) => setRedact('phones', v)} />
                  <Toggle label={t('secretsKeys')} checked={options.redaction.secrets} onChange={(v) => setRedact('secrets', v)} />
                </div>

                <div class="row gap">
                  <button class="ghost sm" onClick={onSavePreset}>{t('savePreset')}</button>
                  {presets.map((p) => (
                    <button key={p.name} class="ghost sm" onClick={() => applyPreset(p)}>{p.name}</button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div class="actions">
            <button class="ghost" onClick={onPreview} disabled={!data || !!busy}>
              {busy === 'previewing' ? t('rendering') : t('preview')}
            </button>
            <button class="primary" onClick={onExport} disabled={!data || selectedCount === 0 || !!busy}>
              {busy === 'exporting' ? t('exporting') : t('exportFormat', formatLabel(options.format))}
            </button>
          </div>

          {receipt && (
            <section class="card receipt">
              <div class="ok">{t('savedLocally')}</div>
              <div class="mono small">{receipt.filename}</div>
              <div class="muted small">
                {receipt.warnings
                  ? t('receiptSummaryWarnings', [formatBytes(receipt.size), String(receipt.included), String(receipt.assets), String(receipt.warnings)])
                  : t('receiptSummary', [formatBytes(receipt.size), String(receipt.included), String(receipt.assets)])}
              </div>
              {receipt.sha256 && <div class="mono tiny muted">sha256 {receipt.sha256.slice(0, 24)}…</div>}
            </section>
          )}

          {previewHtml && (
            <section class="card">
              <div class="row between">
                <label class="lbl">{t('preview')}</label>
                <button class="link" onClick={() => setPreviewHtml(null)}>{t('close')}</button>
              </div>
              <iframe class="preview" sandbox="" srcdoc={previewHtml} title={t('exportPreviewTitle')} />
            </section>
          )}
        </>
      )}

      <section class="card about">
        <div class="row between">
          <div class="brand-name">{t('aboutProduct', productShort)}</div>
          <span class="muted tiny">v{version}</span>
        </div>
        <p class="muted small about-txt">
          {t('aboutText', productShort)}
        </p>
        <p class="muted small about-txt">
          {t('omlText')}
        </p>
        <div class="row gap">
          <a class="ghost sm about-link" href="https://github.com/One-Million-Lines" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a class="ghost sm about-link" href="https://onemillionlines.com" target="_blank" rel="noopener noreferrer">
            One Million Lines
          </a>
        </div>
      </section>

      <footer class="ftr">
        <span class="muted tiny">{t('footerPrivacy')}</span>
        <FooterActions version={version} />
      </footer>

      {reviewPromptOpen && (
        <ReviewPrompt
          productName={productShort}
          version={version}
          onClose={() => setReviewPromptOpen(false)}
        />
      )}
    </div>
  );
}

function FooterActions({ version }: { version: string }) {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <>
      <div class="row gap">
        <a class="tiny" href="https://github.com/One-Million-Lines" target="_blank" rel="noopener noreferrer">
          {t('openSource')}
        </a>
        <a
          class="tiny"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setFeedbackOpen(true);
          }}
        >
          {t('feedback')}
        </a>
        <span class="muted tiny">v{version}</span>
      </div>
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </>
  );
}

function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<FeedbackType>('bug');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const submit = async () => {
    const text = description.trim();
    if (!text) {
      setError(t('pleaseDescribeFeedback'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(FEEDBACK_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extension: REVIEW.extensionId,
          version: FEEDBACK_VERSION,
          type,
          description: text,
          honeypot,
          timestamp: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error('Request failed');
      setSuccess(true);
      setDescription('');
      setHoneypot('');
    } catch {
      setError(t('couldNotSendFeedback'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div class="feedback-modal" onClick={(e) => { if (e.currentTarget === e.target) onClose(); }}>
      <div class="feedback-card">
        <div class="row between">
          <div>
            <div class="brand-name">{t('sendFeedback')}</div>
            <div class="muted small">{t('helpImprove')}</div>
          </div>
          <button type="button" class="ghost sm" onClick={onClose}>{t('close')}</button>
        </div>
        {success ? (
          <div class="note">{t('thanksFeedbackSent')}</div>
        ) : (
          <>
            <Field label={t('feedbackType')}>
              <select value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value as FeedbackType)}>
                <option value="bug">{t('bugReport')}</option>
                <option value="suggestion">{t('suggestion')}</option>
                <option value="praise">{t('praise')}</option>
                <option value="other">{t('other')}</option>
              </select>
            </Field>
            <Field label={t('description')}>
              <textarea
                class="feedback-textarea"
                placeholder={t('describeFeedbackPlaceholder')}
                maxLength={2000}
                value={description}
                onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
              />
            </Field>
            <label class="feedback-honeypot" aria-hidden="true">
              {t('leaveThisEmpty')}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onInput={(e) => setHoneypot((e.target as HTMLInputElement).value)}
              />
            </label>
            {error ? <div class="alert">{error}</div> : null}
          </>
        )}
        <div class="row gap feedback-actions">
          {success ? (
            <button type="button" class="primary" onClick={onClose}>{t('done')}</button>
          ) : (
            <>
              <button type="button" class="ghost" onClick={onClose} disabled={submitting}>{t('cancel')}</button>
              <button type="button" class="primary" onClick={submit} disabled={submitting}>
                {submitting ? t('sending') : t('sendFeedback')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ subcomponents ------------------------------ */

function MessagePicker(props: {
  data: ConversationExport;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onAll: () => void;
  onNone: () => void;
  onInvert: () => void;
}) {
  return (
    <div class="picker">
      <div class="row gap sm-row">
        <button class="link" onClick={props.onAll}>{t('all')}</button>
        <button class="link" onClick={props.onNone}>{t('none')}</button>
        <button class="link" onClick={props.onInvert}>{t('invert')}</button>
      </div>
      <div class="msg-list">
        {props.data.messages.map((m) => (
          <label key={m.id} class={`msg-item ${m.role}`}>
            <input type="checkbox" checked={props.selected.has(m.id)} onChange={() => props.onToggle(m.id)} />
            <span class="msg-role">{m.authorLabel ?? m.role}</span>
            <span class="msg-snip">{snippet(m)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function Segmented(props: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div class="seg">
      {props.options.map(([val, label]) => (
        <button key={val} class={`seg-btn ${props.value === val ? 'active' : ''}`} onClick={() => props.onChange(val)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="tgl">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange((e.target as HTMLInputElement).checked)} />
      <span>{props.label}</span>
    </label>
  );
}

function Field(props: { label: string; children: ComponentChildren }) {
  return (
    <label class="field">
      <span class="field-lbl">{props.label}</span>
      {props.children}
    </label>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#10a37f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <polyline points="8 11 11 14 16 9" />
    </svg>
  );
}

/* ------------------------------ helpers ------------------------------ */

function snippet(m: ConversationExport['messages'][number]): string {
  const text = m.blocks.map(blockToPlain).find((t) => t.trim()) ?? '';
  return text.replace(/\s+/g, ' ').slice(0, 80);
}

function formatLabel(id: string): string {
  return FORMATS.find((f) => f.id === id)?.label ?? id.toUpperCase();
}

function productShortName(productId: string): string {
  switch (productId) {
    case 'chatgpt':
      return t('extShortNameChatgpt');
    case 'claude':
      return t('extShortNameClaude');
    case 'gemini':
      return t('extShortNameGemini');
    default:
      return t('extShortNameUniversal');
  }
}

function assetSummary(counts: { images: number; files: number; missing: number }): string {
  const captured =
    counts.images > 0 && counts.files > 0
      ? t('assetSummaryImagesFiles', [String(counts.images), String(counts.files)])
      : counts.images > 0
        ? t('assetSummaryImages', String(counts.images))
        : t('assetSummaryFiles', String(counts.files));
  return counts.missing > 0
    ? `${captured} · ${t('assetSummaryMissing', String(counts.missing))}`
    : captured;
}

function compatibilityLabel(compatibility: ProviderStatus['compatibility'] | undefined): string {
  switch (compatibility) {
    case 'supported':
      return t('compatSupported');
    case 'degraded':
      return t('compatDegraded');
    case 'unavailable':
      return t('compatUnavailable');
    default:
      return '';
  }
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
