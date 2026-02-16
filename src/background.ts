const MAX_NETWORK_EVENTS = 5000;
const MAX_NETWORK_REQUESTS = 3000;

const SUPPORTED_TOOLS = [
  'tab.getActive',
  'tab.navigate',
  'dom.get',
  'screenshot.capture',
  'ui.click',
  'ui.type',
  'ui.pressEnter',
  'automation.claude.newChat',
  'network.start',
  'network.stop',
  'network.export',
  'network.clear'
] as const;

type PanelMessage =
  | { type: 'PANEL_GET_STATE' }
  | { type: 'PANEL_RUN_TOOL'; method: string; params?: Record<string, unknown> };

type NetworkRequestEntry = {
  requestId: string;
  url: string;
  method: string;
  resourceType?: string;
  startTime?: number;
  initiatorType?: string;
  status?: number;
  statusText?: string;
  mimeType?: string;
  protocol?: string;
  responseTime?: number;
  encodedDataLength?: number;
  failed?: boolean;
  failureReason?: string;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
};

type NetworkEventEntry = {
  at: string;
  method: string;
  params: Record<string, unknown>;
};

type NetworkSession = {
  tabId: number;
  attached: boolean;
  startedAt: string;
  stoppedAt?: string;
  requests: Map<string, NetworkRequestEntry>;
  events: NetworkEventEntry[];
};

const networkSessions = new Map<number, NetworkSession>();

function nowIso(): string {
  return new Date().toISOString();
}

async function ensureSidePanelBehavior(): Promise<void> {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (error) {
    console.error('Failed to set side panel behavior', error);
  }
}

function sanitizeHeaderObject(headers: unknown): Record<string, string> {
  if (!headers || typeof headers !== 'object') {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (typeof value === 'string') {
      result[key] = value;
    }
  }

  return result;
}

function summarizeNetworkSession(session: NetworkSession): Record<string, unknown> {
  const entries = Array.from(session.requests.values());
  const failedCount = entries.filter((entry) => entry.failed).length;

  return {
    tabId: session.tabId,
    attached: session.attached,
    startedAt: session.startedAt,
    stoppedAt: session.stoppedAt || null,
    requestCount: entries.length,
    failedCount,
    eventCount: session.events.length
  };
}

function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseScriptResult(result: unknown, fallbackError: string): Record<string, unknown> {
  if (!result || typeof result !== 'object') {
    throw new Error(fallbackError);
  }

  return result as Record<string, unknown>;
}

async function getTargetTab(tabId?: number): Promise<chrome.tabs.Tab> {
  if (typeof tabId === 'number') {
    const tab = await chrome.tabs.get(tabId);
    if (!tab?.id) {
      throw new Error(`Tab not found: ${tabId}`);
    }
    return tab;
  }

  const activeTabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeTab = activeTabs[0];
  if (!activeTab?.id) {
    throw new Error('No active tab found');
  }
  return activeTab;
}

async function attachNetworkDebugger(tabId: number): Promise<void> {
  try {
    await chrome.debugger.attach({ tabId }, '1.3');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes('Another debugger is already attached')) {
      throw error;
    }
  }

  await chrome.debugger.sendCommand({ tabId }, 'Network.enable', {});
}

async function detachNetworkDebugger(tabId: number): Promise<void> {
  try {
    await chrome.debugger.sendCommand({ tabId }, 'Network.disable', {});
  } catch {
    // Ignore when already disabled/detached.
  }

  try {
    await chrome.debugger.detach({ tabId });
  } catch {
    // Ignore when already detached.
  }
}

chrome.debugger.onEvent.addListener((source, method, params) => {
  if (typeof source.tabId !== 'number') {
    return;
  }

  const session = networkSessions.get(source.tabId);
  if (!session) {
    return;
  }

  if (session.events.length < MAX_NETWORK_EVENTS) {
    session.events.push({
      at: nowIso(),
      method,
      params: (params || {}) as Record<string, unknown>
    });
  }

  if (method === 'Network.requestWillBeSent') {
    const requestId =
      typeof (params as { requestId?: unknown }).requestId === 'string'
        ? (params as { requestId: string }).requestId
        : null;

    if (!requestId) {
      return;
    }

    const requestData = (params as { request?: Record<string, unknown> }).request || {};

    if (session.requests.size >= MAX_NETWORK_REQUESTS && !session.requests.has(requestId)) {
      return;
    }

    session.requests.set(requestId, {
      requestId,
      url: typeof requestData.url === 'string' ? requestData.url : '',
      method: typeof requestData.method === 'string' ? requestData.method : 'GET',
      resourceType:
        typeof (params as { type?: unknown }).type === 'string' ? (params as { type: string }).type : undefined,
      startTime:
        typeof (params as { timestamp?: unknown }).timestamp === 'number'
          ? (params as { timestamp: number }).timestamp
          : undefined,
      initiatorType:
        typeof (params as { initiator?: Record<string, unknown> }).initiator?.type === 'string'
          ? (params as { initiator: { type: string } }).initiator.type
          : undefined,
      requestHeaders: sanitizeHeaderObject(requestData.headers)
    });

    return;
  }

  if (method === 'Network.responseReceived') {
    const requestId =
      typeof (params as { requestId?: unknown }).requestId === 'string'
        ? (params as { requestId: string }).requestId
        : null;

    if (!requestId) {
      return;
    }

    const entry = session.requests.get(requestId);
    if (!entry) {
      return;
    }

    const response = (params as { response?: Record<string, unknown> }).response || {};

    entry.status = typeof response.status === 'number' ? response.status : undefined;
    entry.statusText = typeof response.statusText === 'string' ? response.statusText : undefined;
    entry.mimeType = typeof response.mimeType === 'string' ? response.mimeType : undefined;
    entry.protocol = typeof response.protocol === 'string' ? response.protocol : undefined;
    entry.responseTime =
      typeof (params as { timestamp?: unknown }).timestamp === 'number'
        ? (params as { timestamp: number }).timestamp
        : undefined;
    entry.responseHeaders = sanitizeHeaderObject(response.headers);

    return;
  }

  if (method === 'Network.loadingFinished') {
    const requestId =
      typeof (params as { requestId?: unknown }).requestId === 'string'
        ? (params as { requestId: string }).requestId
        : null;

    if (!requestId) {
      return;
    }

    const entry = session.requests.get(requestId);
    if (!entry) {
      return;
    }

    entry.encodedDataLength =
      typeof (params as { encodedDataLength?: unknown }).encodedDataLength === 'number'
        ? (params as { encodedDataLength: number }).encodedDataLength
        : undefined;
    entry.failed = false;

    return;
  }

  if (method === 'Network.loadingFailed') {
    const requestId =
      typeof (params as { requestId?: unknown }).requestId === 'string'
        ? (params as { requestId: string }).requestId
        : null;

    if (!requestId) {
      return;
    }

    const entry = session.requests.get(requestId);
    if (!entry) {
      return;
    }

    entry.failed = true;
    entry.failureReason =
      typeof (params as { errorText?: unknown }).errorText === 'string'
        ? (params as { errorText: string }).errorText
        : 'Unknown';
  }
});

chrome.debugger.onDetach.addListener((source) => {
  if (typeof source.tabId !== 'number') {
    return;
  }

  const session = networkSessions.get(source.tabId);
  if (!session) {
    return;
  }

  session.attached = false;
  session.stoppedAt = nowIso();
});

async function runToolMethod(method: string, params: Record<string, unknown>): Promise<unknown> {
  if (!SUPPORTED_TOOLS.includes(method as (typeof SUPPORTED_TOOLS)[number])) {
    throw new Error(`Unsupported tool method: ${method}`);
  }

  if (method === 'tab.getActive') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);

    return {
      tabId: tab.id,
      windowId: tab.windowId,
      title: tab.title,
      url: tab.url,
      status: tab.status
    };
  }

  if (method === 'tab.navigate') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const url = toNonEmptyString(params.url);
    if (!url) {
      throw new Error('tab.navigate requires a non-empty url');
    }

    if (!/^https?:\/\//i.test(url)) {
      throw new Error('tab.navigate only supports http(s) urls');
    }

    const updatedTab = await chrome.tabs.update(tab.id as number, { url });
    if (!updatedTab?.id) {
      throw new Error('Failed to navigate tab');
    }

    return {
      tabId: updatedTab.id,
      windowId: updatedTab.windowId,
      url: updatedTab.url,
      status: updatedTab.status
    };
  }

  if (method === 'dom.get') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const selector = typeof params.selector === 'string' ? params.selector : '';
    const includeHtml = params.includeHtml !== false;
    const includeText = params.includeText !== false;
    const maxLength = typeof params.maxLength === 'number' ? Math.max(100, Math.floor(params.maxLength)) : 100_000;

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id as number },
      args: [{ selector, includeHtml, includeText, maxLength }],
      func: (options: { selector: string; includeHtml: boolean; includeText: boolean; maxLength: number }) => {
        const target = options.selector ? document.querySelector(options.selector) : document.documentElement;
        if (!target) {
          return {
            ok: false,
            error: `Selector not found: ${options.selector}`
          };
        }

        const html = options.includeHtml ? (target as HTMLElement).outerHTML : '';
        const text = options.includeText ? (target as HTMLElement).innerText : '';

        return {
          ok: true,
          title: document.title,
          url: location.href,
          selector: options.selector || 'document.documentElement',
          html: html.slice(0, options.maxLength),
          text: text.slice(0, options.maxLength),
          truncated: html.length + text.length > options.maxLength,
          lengths: {
            html: html.length,
            text: text.length
          }
        };
      }
    });

    if (!result?.result || typeof result.result !== 'object') {
      throw new Error('Failed to read DOM snapshot');
    }

    const domResult = result.result as Record<string, unknown>;
    if (!domResult.ok) {
      throw new Error(typeof domResult.error === 'string' ? domResult.error : 'DOM query failed');
    }

    return {
      tabId: tab.id,
      ...domResult
    };
  }

  if (method === 'ui.click') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const selector = toNonEmptyString(params.selector);
    if (!selector) {
      throw new Error('ui.click requires selector');
    }

    const index = typeof params.index === 'number' ? Math.max(0, Math.floor(params.index)) : 0;

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id as number },
      args: [{ selector, index }],
      func: (options: { selector: string; index: number }) => {
        const candidates = Array.from(document.querySelectorAll(options.selector)) as HTMLElement[];
        if (candidates.length === 0) {
          return {
            ok: false,
            error: `Selector not found: ${options.selector}`
          };
        }

        const clampedIndex = Math.min(options.index, candidates.length - 1);
        const target = candidates[clampedIndex];
        target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
        target.focus();
        target.click();

        return {
          ok: true,
          selector: options.selector,
          index: clampedIndex,
          totalMatches: candidates.length,
          tagName: target.tagName.toLowerCase(),
          text: (target.innerText || target.textContent || '').trim().slice(0, 120)
        };
      }
    });

    const clickResult = parseScriptResult(result?.result, 'Failed to run ui.click');
    if (!clickResult.ok) {
      throw new Error(typeof clickResult.error === 'string' ? clickResult.error : 'ui.click failed');
    }

    return {
      tabId: tab.id,
      ...clickResult
    };
  }

  if (method === 'ui.type') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const selector = toNonEmptyString(params.selector);
    if (!selector) {
      throw new Error('ui.type requires selector');
    }

    const text = typeof params.text === 'string' ? params.text : '';
    const clear = params.clear !== false;
    const pressEnter = params.pressEnter === true;

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id as number },
      args: [{ selector, text, clear, pressEnter }],
      func: (options: { selector: string; text: string; clear: boolean; pressEnter: boolean }) => {
        const target = document.querySelector(options.selector) as
          | (HTMLInputElement | HTMLTextAreaElement | HTMLElement)
          | null;

        if (!target) {
          return {
            ok: false,
            error: `Selector not found: ${options.selector}`
          };
        }

        target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
        target.focus();

        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          const nextValue = options.clear ? options.text : `${target.value}${options.text}`;
          target.value = nextValue;
          target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (target.isContentEditable) {
          const current = target.textContent || '';
          target.textContent = options.clear ? options.text : `${current}${options.text}`;
          target.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          return {
            ok: false,
            error: 'Target must be input, textarea, or contentEditable'
          };
        }

        if (options.pressEnter) {
          target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
          target.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', bubbles: true }));
          target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
        }

        return {
          ok: true,
          selector: options.selector,
          characters: options.text.length,
          clear: options.clear,
          pressEnter: options.pressEnter
        };
      }
    });

    const typeResult = parseScriptResult(result?.result, 'Failed to run ui.type');
    if (!typeResult.ok) {
      throw new Error(typeof typeResult.error === 'string' ? typeResult.error : 'ui.type failed');
    }

    return {
      tabId: tab.id,
      ...typeResult
    };
  }

  if (method === 'ui.pressEnter') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const selector = toNonEmptyString(params.selector);

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id as number },
      args: [{ selector }],
      func: (options: { selector: string | null }) => {
        const target = options.selector
          ? (document.querySelector(options.selector) as HTMLElement | null)
          : (document.activeElement as HTMLElement | null);

        if (!target) {
          return {
            ok: false,
            error: options.selector ? `Selector not found: ${options.selector}` : 'No active element to send Enter'
          };
        }

        target.focus();
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        target.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', bubbles: true }));
        target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));

        return {
          ok: true,
          selector: options.selector || null,
          tagName: target.tagName.toLowerCase()
        };
      }
    });

    const enterResult = parseScriptResult(result?.result, 'Failed to run ui.pressEnter');
    if (!enterResult.ok) {
      throw new Error(typeof enterResult.error === 'string' ? enterResult.error : 'ui.pressEnter failed');
    }

    return {
      tabId: tab.id,
      ...enterResult
    };
  }

  if (method === 'automation.claude.newChat') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const selectors =
      Array.isArray(params.selectors) && params.selectors.every((value) => typeof value === 'string')
        ? params.selectors
        : [
            'a[href="/new"]',
            'button[aria-label*="new chat" i]',
            'button[aria-label*="new conversation" i]',
            'button[aria-label*="새 채팅" i]',
            '[data-testid*="new-chat" i]',
            '[data-testid*="newChat" i]'
          ];
    const keywords =
      Array.isArray(params.keywords) && params.keywords.every((value) => typeof value === 'string')
        ? params.keywords
        : ['new chat', 'new conversation', '새 채팅', '새 대화'];

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id as number },
      args: [{ selectors, keywords }],
      func: (options: { selectors: string[]; keywords: string[] }) => {
        if (!location.hostname.endsWith('claude.ai')) {
          return {
            ok: false,
            error: `Current host is ${location.hostname}. Open claude.ai first.`
          };
        }

        const isVisible = (element: HTMLElement) => {
          const style = window.getComputedStyle(element);
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
            return false;
          }
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        };

        for (const selector of options.selectors) {
          const element = document.querySelector(selector) as HTMLElement | null;
          if (!element || !isVisible(element)) {
            continue;
          }

          element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
          element.focus();
          element.click();
          return {
            ok: true,
            action: 'click',
            matchedBy: 'selector',
            selector,
            text: (element.innerText || element.textContent || '').trim().slice(0, 120)
          };
        }

        const loweredKeywords = options.keywords.map((keyword) => keyword.toLowerCase());
        const candidates = Array.from(document.querySelectorAll('button, a, [role="button"]')) as HTMLElement[];

        for (const element of candidates) {
          if (!isVisible(element)) {
            continue;
          }

          const label = `${element.innerText || ''} ${element.getAttribute('aria-label') || ''}`.toLowerCase();
          if (!loweredKeywords.some((keyword) => label.includes(keyword))) {
            continue;
          }

          element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
          element.focus();
          element.click();
          return {
            ok: true,
            action: 'click',
            matchedBy: 'keyword',
            text: (element.innerText || element.textContent || '').trim().slice(0, 120)
          };
        }

        location.href = 'https://claude.ai/new';
        return {
          ok: true,
          action: 'navigate',
          url: 'https://claude.ai/new'
        };
      }
    });

    const automationResult = parseScriptResult(result?.result, 'Failed to run automation.claude.newChat');
    if (!automationResult.ok) {
      throw new Error(
        typeof automationResult.error === 'string' ? automationResult.error : 'automation.claude.newChat failed'
      );
    }

    return {
      tabId: tab.id,
      ...automationResult
    };
  }

  if (method === 'screenshot.capture') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const format = params.format === 'jpeg' ? 'jpeg' : 'png';
    const quality =
      format === 'jpeg' && typeof params.quality === 'number'
        ? Math.min(100, Math.max(0, Math.floor(params.quality)))
        : undefined;
    const includeDataUrl = params.includeDataUrl !== false;

    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format,
      quality
    });

    return {
      tabId: tab.id,
      title: tab.title,
      url: tab.url,
      format,
      byteLengthApprox: Math.floor((dataUrl.length * 3) / 4),
      dataUrl: includeDataUrl ? dataUrl : undefined
    };
  }

  if (method === 'network.start') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const tabId = tab.id as number;

    const session: NetworkSession = {
      tabId,
      attached: false,
      startedAt: nowIso(),
      requests: new Map(),
      events: []
    };

    networkSessions.set(tabId, session);
    await attachNetworkDebugger(tabId);
    session.attached = true;

    return summarizeNetworkSession(session);
  }

  if (method === 'network.stop') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const tabId = tab.id as number;
    const session = networkSessions.get(tabId);

    if (!session) {
      throw new Error(`No network capture session for tab ${tabId}`);
    }

    await detachNetworkDebugger(tabId);
    session.attached = false;
    session.stoppedAt = nowIso();

    return summarizeNetworkSession(session);
  }

  if (method === 'network.export') {
    const tab = await getTargetTab(typeof params.tabId === 'number' ? params.tabId : undefined);
    const tabId = tab.id as number;
    const session = networkSessions.get(tabId);

    if (!session) {
      throw new Error(`No network capture session for tab ${tabId}`);
    }

    const maxEntries = typeof params.maxEntries === 'number' ? Math.max(1, Math.floor(params.maxEntries)) : 500;
    const includeEvents = params.includeEvents === true;

    const requests = Array.from(session.requests.values())
      .sort((a, b) => (a.startTime || 0) - (b.startTime || 0))
      .slice(0, maxEntries)
      .map((entry) => ({ ...entry }));

    return {
      ...summarizeNetworkSession(session),
      maxEntries,
      requests,
      events: includeEvents ? session.events : undefined
    };
  }

  const tabId = typeof params.tabId === 'number' ? params.tabId : undefined;
  if (typeof tabId === 'number') {
    networkSessions.delete(tabId);
    return {
      cleared: 1,
      tabId
    };
  }

  const cleared = networkSessions.size;
  networkSessions.clear();

  return { cleared };
}

async function getPanelState(): Promise<Record<string, unknown>> {
  return {
    mode: 'no_install',
    ready: true,
    extensionId: chrome.runtime.id,
    extensionVersion: chrome.runtime.getManifest().version,
    supportedTools: SUPPORTED_TOOLS,
    networkSessions: Array.from(networkSessions.values()).map((session) => summarizeNetworkSession(session))
  };
}

chrome.runtime.onMessage.addListener((message: PanelMessage, _sender, sendResponse) => {
  void (async () => {
    try {
      if (message.type === 'PANEL_GET_STATE') {
        sendResponse({ ok: true, state: await getPanelState() });
        return;
      }

      if (message.type === 'PANEL_RUN_TOOL') {
        const result = await runToolMethod(message.method, message.params || {});
        sendResponse({ ok: true, result });
        return;
      }

      sendResponse({ ok: false, error: 'Unknown message type' });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  })();

  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  void ensureSidePanelBehavior();
});

chrome.runtime.onStartup.addListener(() => {
  void ensureSidePanelBehavior();
});

void ensureSidePanelBehavior();
