import type { PanelState } from './types';

export const FALLBACK_STATE: PanelState = {
  mode: 'no_install',
  ready: true,
  extensionId: '',
  extensionVersion: '',
  supportedTools: [],
  networkSessions: []
};

export const INITIAL_OUTPUT = 'Ready. No install required.';
