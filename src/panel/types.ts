export type PanelState = {
  mode: 'no_install';
  ready: boolean;
  extensionId: string;
  extensionVersion: string;
  supportedTools: string[];
  networkSessions: Array<Record<string, unknown>>;
};

export type PanelResponse<T = unknown> = {
  ok?: boolean;
  state?: PanelState;
  result?: T;
  error?: string;
};

export type ToolDefinition = {
  label: string;
  method: string;
  params?: Record<string, unknown>;
};
