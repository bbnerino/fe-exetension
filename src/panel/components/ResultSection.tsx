type ResultSectionProps = {
  output: string;
  toolCount: number;
};

function ResultSection({ output, toolCount }: ResultSectionProps) {
  return (
    <section className="min-h-0 rounded-lg border border-white/15 bg-[#070b14] p-2">
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">Result</p>
        <p className="text-[10px] text-slate-400">Tools: {toolCount}</p>
      </div>
      <pre className="h-full overflow-auto rounded-md bg-black/30 p-2 text-[11px] leading-5 text-slate-200">{output}</pre>
    </section>
  );
}

export default ResultSection;
