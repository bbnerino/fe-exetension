import { useMemo, useState } from 'react';

type UiClickSectionProps = {
  busy: boolean;
  onRunTool: (method: string, params?: Record<string, unknown>) => Promise<void>;
};

function UiClickSection({ busy, onRunTool }: UiClickSectionProps) {
  const [selector, setSelector] = useState('');
  const [indexText, setIndexText] = useState('0');
  const [localError, setLocalError] = useState('');

  const parsedIndex = useMemo(() => {
    const parsed = Number.parseInt(indexText, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return 0;
    }

    return parsed;
  }, [indexText]);

  const handleRun = () => {
    const normalizedSelector = selector.trim();
    if (!normalizedSelector) {
      setLocalError('Selector is required');
      return;
    }

    setLocalError('');
    void onRunTool('ui.click', { selector: normalizedSelector, index: parsedIndex });
  };

  return (
    <section className="rounded-lg border border-white/15 bg-[#0b111d] p-2">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-300">UI Click</p>
      <div className="grid grid-cols-[1fr_72px_auto] gap-2">
        <input
          type="text"
          value={selector}
          onChange={(event) => setSelector(event.target.value)}
          disabled={busy}
          placeholder='e.g. button[aria-label*="new chat" i]'
          className="rounded-md border border-white/20 bg-black/25 px-2 py-1 text-[11px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-300/50"
        />
        <input
          type="number"
          min={0}
          value={indexText}
          onChange={(event) => setIndexText(event.target.value)}
          disabled={busy}
          className="rounded-md border border-white/20 bg-black/25 px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-cyan-300/50"
          title="Match index"
        />
        <button
          type="button"
          disabled={busy}
          onClick={handleRun}
          className="rounded-md border border-amber-300/35 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-100 disabled:opacity-40"
        >
          Run Click
        </button>
      </div>
      <p className="mt-2 text-[10px] text-slate-400">Runs `ui.click` on active tab with selector + index.</p>
      {localError ? <p className="mt-1 text-[10px] text-rose-300">{localError}</p> : null}
    </section>
  );
}

export default UiClickSection;
