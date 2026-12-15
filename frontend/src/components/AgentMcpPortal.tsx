import React, { useState, useEffect } from 'react';
import { Bot, KeyRound, Server, Play, ShieldAlert, CheckCircle2, Copy, Check } from 'lucide-react';
import { API_BASE, callMcpEndpoint } from '../api';

const AGENT_PRESETS = [
  {
    id: 'agent-viewer-01',
    key: 'nke_agent_view_secret_2026',
    role: 'agent_readonly',
    desc: 'Read-only catalog, inventory & sales (writes/deletes blocked)',
  },
  {
    id: 'agent-manager-01',
    key: 'nke_agent_mgr_secret_2026',
    role: 'agent_manager',
    desc: 'Read + Write inventory & products + Prompt (delete blocked)',
  },
  {
    id: 'agent-admin-01',
    key: 'nke_agent_adm_secret_2026',
    role: 'agent_admin',
    desc: 'Full admin agent access (*)',
  },
];

export const AgentMcpPortal: React.FC<{ onDataMutated: () => void }> = ({ onDataMutated }) => {
  const [agentId, setAgentId] = useState('agent-viewer-01');
  const [apiKey, setApiKey] = useState('nke_agent_view_secret_2026');
  const [agentToken, setAgentToken] = useState<string | null>(null);
  const [agentInfo, setAgentInfo] = useState<Record<string, unknown> | null>(null);
  const [jsonOutput, setJsonOutput] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [mcpTool, setMcpTool] = useState('get_low_stock_alerts');
  const [mcpArgsText, setMcpArgsText] = useState('{}');

  useEffect(() => {
    fetch(`${API_BASE}/api/agent/manifest`)
      .then((r) => r.json())
      .then((d) => setJsonOutput(JSON.stringify(d, null, 2)))
      .catch(() => {});
  }, []);

  const handleAgentLogin = async () => {
    setStatusMsg(null);
    const res = await fetch(`${API_BASE}/api/agent/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent_id: agentId, api_key: apiKey }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg({ ok: false, text: data.message || 'Agent login failed' });
      return;
    }
    setAgentToken(data.token);
    setAgentInfo(data.agent);
    setStatusMsg({ ok: true, text: `Authenticated as ${data.agent.agent_id} (${data.agent.role})` });
    setJsonOutput(JSON.stringify(data, null, 2));
  };

  const queryAgentJson = async (endpoint: string) => {
    if (!agentToken && endpoint !== '/api/agent/manifest') {
      setStatusMsg({ ok: false, text: 'Authenticate an Agent first to obtain an Agent JWT.' });
      return;
    }
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: agentToken ? { Authorization: `Bearer ${agentToken}` } : {},
    });
    const data = await res.json();
    setStatusMsg({ ok: res.ok, text: `GET ${endpoint} -> HTTP ${res.status}` });
    setJsonOutput(JSON.stringify(data, null, 2));
  };

  const runMcpTool = async () => {
    if (!agentToken) {
      setStatusMsg({ ok: false, text: 'Authenticate an Agent first so MCP enforces that agent’s RBAC role.' });
      return;
    }
    let parsedArgs = {};
    try {
      parsedArgs = JSON.parse(mcpArgsText || '{}');
    } catch {
      setStatusMsg({ ok: false, text: 'Invalid JSON in MCP Tool Arguments.' });
      return;
    }

    const data = await callMcpEndpoint<{ tool?: string; isError?: boolean; result?: unknown }>('/mcp/call', {
      method: 'POST',
      headers: { Authorization: `Bearer ${agentToken}` },
      body: JSON.stringify({ tool: mcpTool, arguments: parsedArgs }),
    });

    const isErr = Boolean(data.isError || (data as Record<string, unknown>).error);
    setStatusMsg({
      ok: !isErr,
      text: isErr ? `MCP Tool '${mcpTool}' blocked or returned error` : `MCP Tool '${mcpTool}' executed successfully`,
    });
    setJsonOutput(JSON.stringify(data, null, 2));
    if (!isErr && (mcpTool === 'update_inventory' || mcpTool === 'create_product' || mcpTool === 'delete_product')) {
      onDataMutated();
    }
  };

  const copyOutput = () => {
    navigator.clipboard.writeText(jsonOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Agent Login & JSON Endpoints */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">1. Agent Authentication &amp; JSON Endpoints</h2>
              <p className="text-[11px] text-slate-500">Issue scoped Agent JWTs and inspect `/api/agent/*` responses.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {AGENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setAgentId(p.id);
                  setApiKey(p.key);
                }}
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  agentId === p.id
                    ? 'bg-indigo-50/70 border-indigo-300'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">{p.id}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-indigo-700">
                    {p.role}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              placeholder="agent_id"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="api_key"
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <button
            onClick={handleAgentLogin}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <KeyRound className="w-4 h-4" />
            <span>Authenticate Agent &amp; Issue JWT</span>
          </button>

          {agentInfo && (
            <div className="text-xs p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              Active Agent: <strong>{String(agentInfo.agent_id)}</strong> · Role:{' '}
              <strong className="text-indigo-700">{String(agentInfo.role)}</strong>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Query Agentic JSON Endpoints
            </div>
            <div className="flex flex-wrap gap-2">
              {['/api/agent/manifest', '/api/agent/catalog', '/api/agent/inventory', '/api/agent/sales'].map((ep) => (
                <button
                  key={ep}
                  onClick={() => queryAgentJson(ep)}
                  className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-slate-700 cursor-pointer"
                >
                  GET {ep.replace('/api/agent', '')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* MCP Tool Runner */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">2. MCP Server Tool Runner (Port 4100)</h2>
              <p className="text-[11px] text-slate-500">
                Execute MCP tools with the active Agent JWT to verify RBAC enforcement.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select MCP Tool</label>
            <select
              value={mcpTool}
              onChange={(e) => {
                const t = e.target.value;
                setMcpTool(t);
                if (t === 'get_product_by_sku') setMcpArgsText('{"sku": "NKE-AF1-001"}');
                else if (t === 'update_inventory') setMcpArgsText('{"sku": "NKE-AJ1-003", "delta": 10}');
                else if (t === 'create_product')
                  setMcpArgsText('{"sku": "NKE-MCP-99", "name": "Nike MCP Test Shoe", "category": "Footwear", "price": 155, "stock_quantity": 20}');
                else if (t === 'delete_product') setMcpArgsText('{"sku": "NKE-MCP-99"}');
                else if (t === 'execute_prompt_command') setMcpArgsText('{"prompt": "Show low stock products"}');
                else setMcpArgsText('{}');
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
            >
              <option value="list_products">list_products (catalog:read)</option>
              <option value="get_product_by_sku">get_product_by_sku (catalog:read)</option>
              <option value="get_low_stock_alerts">get_low_stock_alerts (inventory:read)</option>
              <option value="get_sales_summary">get_sales_summary (sales:read)</option>
              <option value="update_inventory">update_inventory (inventory:write)</option>
              <option value="create_product">create_product (catalog:write)</option>
              <option value="delete_product">delete_product (catalog:delete - admin only)</option>
              <option value="execute_prompt_command">execute_prompt_command (prompt:execute)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tool Arguments (JSON)</label>
            <textarea
              rows={5}
              value={mcpArgsText}
              onChange={(e) => setMcpArgsText(e.target.value)}
              className="w-full bg-slate-900 text-indigo-200 border border-slate-200 rounded-xl p-3 text-xs font-mono"
            />
          </div>

          <button
            onClick={runMcpTool}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Play className="w-4 h-4" />
            <span>Execute MCP Tool</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-medium ${
            statusMsg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMsg.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Dark Code Inspector Card for contrast & readability */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-semibold text-slate-300">Live JSON Response Inspector</div>
          <button
            onClick={copyOutput}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
        </div>
        <pre className="text-xs font-mono text-emerald-300/95 overflow-x-auto max-h-96 leading-relaxed">
          {jsonOutput || '// Authenticate an agent or query an endpoint to inspect JSON output'}
        </pre>
      </div>
    </div>
  );
};
