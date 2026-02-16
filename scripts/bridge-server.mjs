import { createServer } from 'node:http';

const PORT = Number.parseInt(process.env.BRIDGE_PORT || '4317', 10);

let nextCommandId = 1;
const queue = [];
const inflight = new Map();
const results = new Map();

function writeJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type'
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Body too large'));
      }
    });

    request.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });

    request.on('error', reject);
  });
}

function nowIso() {
  return new Date().toISOString();
}

function lookupCommandStatus(id) {
  const done = results.get(id);
  if (done) {
    return {
      status: 'done',
      record: done
    };
  }

  const running = inflight.get(id);
  if (running) {
    return {
      status: 'inflight',
      record: running
    };
  }

  const queued = queue.find((entry) => entry.id === id);
  if (queued) {
    return {
      status: 'queued',
      record: queued
    };
  }

  return {
    status: 'not_found',
    record: null
  };
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://127.0.0.1:${PORT}`);

  if (request.method === 'OPTIONS') {
    writeJson(response, 204, { ok: true });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/health') {
    writeJson(response, 200, {
      ok: true,
      now: nowIso(),
      queued: queue.length,
      inflight: inflight.size,
      done: results.size
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/enqueue') {
    try {
      const body = await readJsonBody(request);
      const method = typeof body.method === 'string' ? body.method.trim() : '';
      const params =
        body.params && typeof body.params === 'object' && !Array.isArray(body.params) ? body.params : {};

      if (!method) {
        writeJson(response, 400, { ok: false, error: 'method is required' });
        return;
      }

      const command = {
        id: nextCommandId++,
        method,
        params,
        enqueuedAt: nowIso()
      };

      queue.push(command);
      writeJson(response, 200, {
        ok: true,
        id: command.id,
        queued: queue.length
      });
    } catch (error) {
      writeJson(response, 400, {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/next') {
    const command = queue.shift() || null;
    if (command) {
      inflight.set(command.id, {
        ...command,
        takenAt: nowIso()
      });
    }

    writeJson(response, 200, {
      ok: true,
      command
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/result') {
    try {
      const body = await readJsonBody(request);
      const id = typeof body.id === 'number' ? Math.floor(body.id) : NaN;
      const outcome =
        body.outcome && typeof body.outcome === 'object' && !Array.isArray(body.outcome) ? body.outcome : null;
      const finishedAt = typeof body.finishedAt === 'string' ? body.finishedAt : nowIso();

      if (!Number.isFinite(id) || id <= 0) {
        writeJson(response, 400, { ok: false, error: 'valid numeric id is required' });
        return;
      }

      if (!outcome) {
        writeJson(response, 400, { ok: false, error: 'outcome is required' });
        return;
      }

      const inflightRecord = inflight.get(id);
      inflight.delete(id);

      const record = {
        id,
        command: inflightRecord || null,
        outcome,
        finishedAt
      };

      results.set(id, record);
      writeJson(response, 200, { ok: true });
    } catch (error) {
      writeJson(response, 400, {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/result') {
    const id = Number.parseInt(url.searchParams.get('id') || '', 10);
    if (!Number.isFinite(id) || id <= 0) {
      writeJson(response, 400, { ok: false, error: 'id query is required' });
      return;
    }

    const status = lookupCommandStatus(id);
    writeJson(response, 200, {
      ok: true,
      id,
      status: status.status,
      record: status.record
    });
    return;
  }

  writeJson(response, 404, {
    ok: false,
    error: `Unknown route: ${request.method} ${url.pathname}`
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[bridge] listening on http://127.0.0.1:${PORT}`);
});
