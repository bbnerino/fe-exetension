import PanelHeader from './panel/components/PanelHeader';
import ResultSection from './panel/components/ResultSection';
import ToolSection from './panel/components/ToolSection';
import UiClickSection from './panel/components/UiClickSection';
import { usePanelController } from './panel/hooks/usePanelController';
import { AUTOMATION_TOOLS, NETWORK_TOOLS, PAGE_TOOLS } from './panel/tools';
import {
  AUTOMATION_TOOL_BUTTON_CLASS,
  NETWORK_TOOL_BUTTON_CLASS,
  PAGE_TOOL_BUTTON_CLASS
} from './panel/uiClasses';

function App() {
  const { state, busy, output, readyBadgeClass, refreshState, runTool } = usePanelController();

  return (
    <div className="h-screen w-full overflow-hidden bg-slate-950 text-slate-100">
      <div className="relative flex h-full flex-col">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(123,255,213,0.16),transparent_35%),radial-gradient(circle_at_85%_5%,rgba(255,154,99,0.12),transparent_35%)]" />

        <header className="relative z-10 border-b border-white/10 bg-panel/90 px-3 py-2 backdrop-blur">
          <PanelHeader
            busy={busy}
            ready={state.ready}
            readyBadgeClass={readyBadgeClass}
            extensionId={state.extensionId}
            extensionVersion={state.extensionVersion}
            onRefresh={() => {
              void refreshState();
            }}
            onClearNetworkSessions={() => {
              void runTool('network.clear');
            }}
          />
        </header>

        <main className="relative z-10 grid flex-1 grid-rows-[auto_auto_auto_auto_1fr] gap-2 p-2">
          <ToolSection
            title="Page Tools"
            tools={PAGE_TOOLS}
            busy={busy}
            buttonClassName={PAGE_TOOL_BUTTON_CLASS}
            onRunTool={runTool}
          />

          <ToolSection
            title="Automation Tools"
            tools={AUTOMATION_TOOLS}
            busy={busy}
            buttonClassName={AUTOMATION_TOOL_BUTTON_CLASS}
            onRunTool={runTool}
            footer="Run these on the active tab (Claude UI automation)"
          />

          <ToolSection
            title="Network Tools"
            tools={NETWORK_TOOLS}
            busy={busy}
            buttonClassName={NETWORK_TOOL_BUTTON_CLASS}
            onRunTool={runTool}
            footer={`Captured sessions: ${state.networkSessions.length}`}
          />

          <UiClickSection busy={busy} onRunTool={runTool} />

          <ResultSection output={output} toolCount={state.supportedTools.length} />
        </main>
      </div>
    </div>
  );
}

export default App;
