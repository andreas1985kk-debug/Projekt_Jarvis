// Jarvis bidirectional MCP server (`jarvis-mcp.mjs`) & local IPC bridge (`jarvis-ipc.mjs`) tests. Run: npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { callJarvisIpc, createJarvisIpc } from '../jarvis-ipc.mjs';
import { MCP_TOOLS, buildMcpEntry, handleMcpRequest } from '../jarvis-mcp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const mcpScript = path.resolve(here, '../jarvis-mcp.mjs');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-mcp-test-'));

try {
  const dataDir = path.join(T, 'data'), boardDir = path.join(T, 'board');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(boardDir, { recursive: true });

  // 1. JSON-RPC handshake, notifications, tool listing, unknown method
  const init = await handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'jarvis-mcp');
  assert.equal(await handleMcpRequest({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const listed = await handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(listed.result.tools.length, MCP_TOOLS.length);
  const unk = await handleMcpRequest({ jsonrpc: '2.0', id: 3, method: 'nope' });
  assert.equal(unk.error.code, -32601);

  // 2. Offline Kanban creation & listing without Jarvis running
  const deps = { dataDir, boardDir };
  const created = await handleMcpRequest({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'jarvis_kanban_create', arguments: { title: 'MCP Testkarte', goal: 'Testen' } },
  }, deps);
  assert.ok(!created.result.isError);
  const cJson = JSON.parse(created.result.content[0].text);
  assert.equal(cJson.created.id, 'TASK-001');

  const board = await handleMcpRequest({
    jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'jarvis_kanban_list', arguments: { includeAgents: false } },
  }, deps);
  const bJson = JSON.parse(board.result.content[0].text);
  assert.equal(bJson.cards.length, 1);
  assert.equal(bJson.cards[0].title, 'MCP Testkarte');

  // 3. Live-only actions report clean offline error when Jarvis isn't running
  const speakOff = await handleMcpRequest({
    jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'jarvis_speak', arguments: { text: 'Hallo' } },
  }, deps);
  assert.equal(speakOff.result.isError, true);
  assert.match(speakOff.result.content[0].text, /läuft aktuell nicht/);

  // 4. Local IPC round-trip + auth rejection (gracefully skips loopback bind if sandbox blocks 127.0.0.1)
  try {
    const ipc = await createJarvisIpc({
      dataDir,
      handlers: {
        speak: ({ text }) => ({ spoken: true, text }),
        desktop_ticker: ({ text }) => ({ shown: true, ticker: { text } }),
      },
    });
    const ok = await callJarvisIpc({ dataDir, action: 'speak', params: { text: 'Live ok' } });
    assert.deepEqual(ok, { ok: true, result: { spoken: true, text: 'Live ok' } });
    const badRes = await fetch(`http://127.0.0.1:${ipc.port}/rpc`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-jarvis-token': 'wrong' },
      body: JSON.stringify({ action: 'speak', params: { text: 'hack' } }),
    });
    assert.equal(badRes.status, 401);
    const liveSpeak = await handleMcpRequest({
      jsonrpc: '2.0', id: 7, method: 'tools/call',
      params: { name: 'jarvis_speak', arguments: { text: 'Über IPC' } },
    }, deps);
    assert.ok(!liveSpeak.result.isError);
    assert.match(liveSpeak.result.content[0].text, /Über IPC/);
    await ipc.close();
    assert.equal(fs.existsSync(ipc.ipcFile), false, 'ipc file cleaned up on close');
  } catch (e) {
    if (e?.code !== 'EACCES') throw e;
    console.log('jarvis-ipc loopback test: skipped (sandbox EACCES on 127.0.0.1)');
  }

  // 5. Real stdio child process MCP smoke test
  const child = spawn(process.execPath, [mcpScript], {
    env: { ...process.env, JARVIS_DATA_DIR: dataDir, JARVIS_BOARD_DIR: boardDir },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const lines = [];
  let buf = '';
  const waitLine = (n) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('stdio mcp timeout')), 8000);
    const check = () => {
      if (lines.length >= n) { clearTimeout(t); return res(lines[n - 1]); }
      setTimeout(check, 20);
    };
    check();
  });
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (s) lines.push(JSON.parse(s)); }
  });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'initialize' }) + '\n');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/list' }) + '\n');
  const r1 = await waitLine(1), r2 = await waitLine(2);
  assert.equal(r1.id, 10);
  assert.equal(r2.result.tools.some((t) => t.name === 'jarvis_desktop_ticker'), true);
  child.kill();

  const cfgEntry = buildMcpEntry();
  assert.ok(cfgEntry.command && cfgEntry.args[0].endsWith('jarvis-mcp.mjs'));
  console.log('jarvis mcp tests: passed');
} finally {
  fs.rmSync(T, { recursive: true, force: true });
}
