import type { ToolDefinition } from './types';

export const PAGE_TOOLS: ToolDefinition[] = [
  { label: 'Active Tab', method: 'tab.getActive' },
  { label: 'Open Claude', method: 'tab.navigate', params: { url: 'https://claude.ai/new' } },
  { label: 'DOM Snapshot', method: 'dom.get', params: { maxLength: 8000 } },
  { label: 'Screenshot Meta', method: 'screenshot.capture', params: { includeDataUrl: false } }
];

export const AUTOMATION_TOOLS: ToolDefinition[] = [
  { label: 'Claude New Chat', method: 'automation.claude.newChat' },
  { label: 'Press Enter', method: 'ui.pressEnter' }
];

export const NETWORK_TOOLS: ToolDefinition[] = [
  { label: 'Net Start', method: 'network.start' },
  { label: 'Net Stop', method: 'network.stop' },
  { label: 'Net Export', method: 'network.export', params: { maxEntries: 100 } }
];
