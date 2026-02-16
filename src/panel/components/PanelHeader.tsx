type PanelHeaderProps = {
  busy: boolean;
  ready: boolean;
  readyBadgeClass: string;
  extensionId: string;
  extensionVersion: string;
  onRefresh: () => void;
  onClearNetworkSessions: () => void;
};

function PanelHeader({
  busy,
  ready,
  readyBadgeClass,
  extensionId,
  extensionVersion,
  onRefresh,
  onClearNetworkSessions
}: PanelHeaderProps) {
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-sm font-semibold tracking-wide">BrowserPliot</h1>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${readyBadgeClass}`}>
          {ready ? 'ready' : 'error'}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onRefresh}
          className="rounded-md border border-slate-300/35 bg-slate-500/10 px-2 py-1 text-[11px] font-medium text-slate-100 transition enabled:hover:bg-slate-500/20 disabled:opacity-40"
        >
          Refresh State
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onClearNetworkSessions}
          className="rounded-md border border-rose-300/30 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-100 transition enabled:hover:bg-rose-500/20 disabled:opacity-40"
        >
          Clear Network Sessions
        </button>
      </div>

      <p className="mt-2 text-[11px] text-slate-300/80">
        Extension: {extensionId || 'n/a'} · v{extensionVersion || 'n/a'}
      </p>
      <p className="text-[11px] text-slate-300/80">Mode: download-only (no companion install)</p>
    </>
  );
}

export default PanelHeader;
