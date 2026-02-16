import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FALLBACK_STATE, INITIAL_OUTPUT } from '../constants';
import type { PanelResponse, PanelState } from '../types';

const BRIDGE_BASE_URL = 'http://127.0.0.1:4317';
const BRIDGE_POLL_INTERVAL_MS = 1200;

type ToolRunOutcome = {
  ok: boolean;
  method: string;
  result?: unknown;
  error?: string;
};

type BridgeCommand = {
  id: number;
  method: string;
  params?: Record<string, unknown>;
};

type BridgeNextResponse = {
  ok?: boolean;
  command?: BridgeCommand | null;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object') {
    return {};
  }

  return value as Record<string, unknown>;
}

export function usePanelController() {
  const [state, setState] = useState<PanelState>(FALLBACK_STATE);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState(INITIAL_OUTPUT);
  const busyRef = useRef(false);
  const bridgePollInFlightRef = useRef(false);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const callBackground = useCallback(
    async <T,>(message: Record<string, unknown>): Promise<PanelResponse<T>> =>
      new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(message, (response: PanelResponse<T>) => {
          const runtimeError = chrome.runtime.lastError;
          if (runtimeError) {
            reject(new Error(runtimeError.message));
            return;
          }
          resolve(response || {});
        });
      }),
    []
  );

  const fetchState = useCallback(async () => {
    const response = await callBackground({ type: 'PANEL_GET_STATE' });
    if (!response.ok || !response.state) {
      throw new Error(response.error || 'Failed to get state');
    }

    setState(response.state);
  }, [callBackground]);

  const refreshState = useCallback(async () => {
    try {
      await fetchState();
    } catch (error) {
      setOutput(`Refresh failed: ${errorMessage(error)}`);
    }
  }, [fetchState]);

  const executeTool = useCallback(
    async (
      method: string,
      params: Record<string, unknown> = {},
      options: { updateOutput?: boolean } = {}
    ): Promise<ToolRunOutcome> => {
      const updateOutput = options.updateOutput !== false;
      setBusy(true);

      try {
        const response = await callBackground({
          type: 'PANEL_RUN_TOOL',
          method,
          params
        });

        if (!response.ok) {
          throw new Error(response.error || `Tool failed: ${method}`);
        }

        if (updateOutput) {
          setOutput(JSON.stringify({ method, result: response.result }, null, 2));
        }
        await fetchState();

        return {
          ok: true,
          method,
          result: response.result
        };
      } catch (error) {
        const message = errorMessage(error);
        if (updateOutput) {
          setOutput(`Tool failed (${method}): ${message}`);
        }

        return {
          ok: false,
          method,
          error: message
        };
      } finally {
        setBusy(false);
      }
    },
    [callBackground, fetchState]
  );

  const runTool = useCallback(
    async (method: string, params: Record<string, unknown> = {}) => {
      await executeTool(method, params, { updateOutput: true });
    },
    [executeTool]
  );

  const sendBridgeResult = useCallback(async (id: number, outcome: ToolRunOutcome) => {
    try {
      await fetch(`${BRIDGE_BASE_URL}/result`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          id,
          outcome,
          finishedAt: new Date().toISOString()
        })
      });
    } catch {
      // Ignore bridge transmission failures to keep panel responsive.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const pollBridge = async () => {
      if (cancelled || bridgePollInFlightRef.current || busyRef.current) {
        return;
      }

      bridgePollInFlightRef.current = true;

      try {
        const response = await fetch(`${BRIDGE_BASE_URL}/next`, { cache: 'no-store' });
        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as BridgeNextResponse;
        const command = payload.command;
        if (!command || typeof command.id !== 'number' || typeof command.method !== 'string') {
          return;
        }

        const outcome = await executeTool(command.method, toObject(command.params), { updateOutput: true });
        await sendBridgeResult(command.id, outcome);
      } catch {
        // Bridge server may be offline. Keep silent and continue polling.
      } finally {
        bridgePollInFlightRef.current = false;
      }
    };

    const timerId = window.setInterval(() => {
      void pollBridge();
    }, BRIDGE_POLL_INTERVAL_MS);

    void pollBridge();

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [executeTool, sendBridgeResult]);

  useEffect(() => {
    void fetchState().catch((error) => {
      setOutput(`Init failed: ${errorMessage(error)}`);
    });
  }, [fetchState]);

  const readyBadgeClass = useMemo(() => {
    return state.ready
      ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40'
      : 'bg-rose-500/20 text-rose-100 ring-1 ring-rose-400/40';
  }, [state.ready]);

  return {
    state,
    busy,
    output,
    readyBadgeClass,
    refreshState,
    runTool
  };
}
