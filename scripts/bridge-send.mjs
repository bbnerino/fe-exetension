const BRIDGE_BASE_URL = process.env.BRIDGE_BASE_URL || 'http://127.0.0.1:4317';
const WAIT_TIMEOUT_MS = Number.parseInt(process.env.BRIDGE_WAIT_TIMEOUT_MS || '45000', 10);
const POLL_INTERVAL_MS = 500;

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function usage() {
  console.error('Usage: npm run bridge:send -- <method> [jsonParams]');
  console.error('Example: npm run bridge:send -- ui.click \'{"selector":"a[href=\\"/projects\\"]","index":0}\'');
}

async function enqueue(method, params) {
  const response = await fetch(`${BRIDGE_BASE_URL}/enqueue`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      method,
      params
    })
  });

  if (!response.ok) {
    throw new Error(`enqueue failed with status ${response.status}`);
  }

  const payload = await response.json();
  if (!payload.ok || typeof payload.id !== 'number') {
    throw new Error(payload.error || 'enqueue response missing id');
  }

  return payload.id;
}

async function waitForResult(id) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < WAIT_TIMEOUT_MS) {
    const response = await fetch(`${BRIDGE_BASE_URL}/result?id=${id}`, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`result lookup failed with status ${response.status}`);
    }

    const payload = await response.json();
    if (payload.status === 'done' && payload.record) {
      return payload.record;
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(`timeout waiting for bridge result after ${WAIT_TIMEOUT_MS}ms`);
}

async function main() {
  const [, , methodArg, paramsArg] = process.argv;
  if (!methodArg) {
    usage();
    process.exitCode = 1;
    return;
  }

  let params = {};
  if (paramsArg) {
    try {
      const parsed = JSON.parse(paramsArg);
      params = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      console.error(`Invalid JSON params: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
      return;
    }
  }

  const id = await enqueue(methodArg, params);
  console.log(`[bridge] queued command #${id}: ${methodArg}`);

  const record = await waitForResult(id);
  console.log(JSON.stringify(record, null, 2));

  if (!record.outcome?.ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`[bridge] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
