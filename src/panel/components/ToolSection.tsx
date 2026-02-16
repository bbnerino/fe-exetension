import type { ToolDefinition } from '../types';

type ToolSectionProps = {
  title: string;
  tools: ToolDefinition[];
  busy: boolean;
  buttonClassName: string;
  onRunTool: (method: string, params?: Record<string, unknown>) => Promise<void>;
  footer?: string;
};

function ToolSection({ title, tools, busy, buttonClassName, onRunTool, footer }: ToolSectionProps) {
  return (
    <section className="rounded-lg border border-white/15 bg-[#0b111d] p-2">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-300">{title}</p>
      <div className="flex flex-wrap gap-2">
        {tools.map((tool) => (
          <button
            key={tool.method}
            type="button"
            disabled={busy}
            onClick={() => {
              void onRunTool(tool.method, tool.params || {});
            }}
            className={buttonClassName}
          >
            {tool.label}
          </button>
        ))}
      </div>
      {footer ? <p className="mt-2 text-[10px] text-slate-400">{footer}</p> : null}
    </section>
  );
}

export default ToolSection;
