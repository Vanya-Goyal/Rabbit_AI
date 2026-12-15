import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  BarChart3,
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  History,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { apiFetch, downloadWithAuth } from '../api';

interface PromptCenterProps {
  onDataMutated: () => void;
  onOpenUploadModal: () => void;
}

interface ChartSpec {
  id: string;
  title: string;
  chartType: 'bar' | 'pie' | 'line';
  xKey: string;
  yKey: string;
  data: Record<string, unknown>[];
}

interface PromptResponse {
  intent: string;
  message: string;
  rows?: Record<string, unknown>[];
  product?: Record<string, unknown>;
  download?: { url: string; filename: string };
  dashboard?: {
    title: string;
    kpis: { label: string; value: string; subtext: string }[];
    charts: ChartSpec[];
    table?: { title: string; columns: string[]; rows: Record<string, unknown>[] };
  };
}

const COLORS = ['#4F46E5', '#0D9488', '#D97706', '#E11D48', '#7C3AED'];

const PROMPT_GROUPS = [
  {
    label: 'Dashboards',
    prompts: [
      'Generate sales and revenue overview dashboard',
      'Generate inventory and warehouse stock dashboard',
    ],
  },
  {
    label: 'CRUD',
    prompts: [
      'Show low stock products',
      'Add Nike ZoomX Invincible 3 in Footwear for $180 with 40 stock',
      'Update stock of NKE-AF1-001 to 175',
      'Delete product NKE-ZOOM-001',
    ],
  },
  {
    label: 'Excel & CSV',
    prompts: ['Export inventory as Excel', 'Download sales report as CSV'],
  },
];

export const PromptCenter: React.FC<PromptCenterProps> = ({ onDataMutated, onOpenUploadModal }) => {
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PromptResponse | null>(null);

  const runPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setHistory((prev) => [trimmed, ...prev.filter((p) => p !== trimmed)].slice(0, 5));

    try {
      const res = await apiFetch<PromptResponse>('/api/prompt/execute', {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed }),
      });
      setResult(res);

      if (res.intent === 'create' || res.intent === 'update' || res.intent === 'delete') {
        onDataMutated();
      }
      if (res.intent === 'export' && res.download) {
        await downloadWithAuth(res.download.url, res.download.filename);
      }
      if (res.intent === 'upload_trigger') {
        onOpenUploadModal();
      }
    } catch (err) {
      setError((err as Error).message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Command Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Prompt Studio</h2>
              <p className="text-xs text-slate-500">
                Run natural-language CRUD, trigger Excel/CSV exports, or compose live analytics dashboards.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runPrompt(prompt);
          }}
          className="flex gap-2.5 mt-4"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Ask anything, e.g. "Generate sales and revenue overview dashboard" or "Show low stock products"'
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 transition shadow-xs cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{loading ? 'Running...' : 'Run Prompt'}</span>
          </button>
        </form>

        {/* Categorized Quick Prompts */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          {PROMPT_GROUPS.map((grp) => (
            <div key={grp.label}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {grp.label}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {grp.prompts.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setPrompt(ex);
                      runPrompt(ex);
                    }}
                    className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 border border-slate-200 text-slate-700 transition cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {history.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <History className="w-3 h-3" /> Recent:
            </span>
            {history.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setPrompt(h);
                  runPrompt(h);
                }}
                className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 truncate max-w-xs cursor-pointer"
              >
                {h}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* RBAC / Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <div className="font-semibold">Action Blocked / Error</div>
            <div className="text-xs text-rose-700 mt-0.5">{error}</div>
          </div>
        </div>
      )}

      {/* Result Area */}
      {result && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-emerald-900 text-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span className="font-medium">{result.message}</span>
            </div>
            <span className="text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 font-semibold">
              {result.intent}
            </span>
          </div>

          {result.download && (
            <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-800 font-medium">
                <Download className="w-4 h-4 text-indigo-600" />
                <span>{result.download.filename}</span>
              </div>
              <button
                onClick={() => downloadWithAuth(result.download!.url, result.download!.filename)}
                className="text-xs px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
              >
                Download Again
              </button>
            </div>
          )}

          {result.intent === 'upload_trigger' && (
            <button
              onClick={onOpenUploadModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Open Excel/CSV Uploader</span>
            </button>
          )}

          {result.product && (
            <div className="bg-slate-900 text-emerald-300 rounded-2xl p-5 overflow-x-auto shadow-xs">
              <pre className="text-xs font-mono">{JSON.stringify(result.product, null, 2)}</pre>
            </div>
          )}

          {result.rows && result.rows.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      {Object.keys(result.rows[0])
                        .slice(0, 8)
                        .map((col) => (
                          <th key={col} className="px-4 py-3 font-semibold">
                            {col}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        {Object.keys(result.rows![0])
                          .slice(0, 8)
                          .map((col) => (
                            <td key={col} className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                              {String(row[col] ?? '')}
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.dashboard && (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                <h3>{result.dashboard.title}</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {result.dashboard.kpis.map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">{kpi.value}</div>
                    <div className="text-[11px] text-slate-400 mt-1">{kpi.subtext}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {result.dashboard.charts.map((chart) => (
                  <div key={chart.id} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                    <h4 className="text-sm font-semibold text-slate-800 mb-4">{chart.title}</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        {chart.chartType === 'bar' ? (
                          <BarChart data={chart.data}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey={chart.xKey} stroke="#64748b" fontSize={11} />
                            <YAxis stroke="#64748b" fontSize={11} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#ffffff',
                                borderColor: '#e2e8f0',
                                borderRadius: '12px',
                                color: '#0f172a',
                              }}
                            />
                            <Bar dataKey={chart.yKey} fill="#4F46E5" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        ) : chart.chartType === 'pie' ? (
                          <PieChart>
                            <Pie
                              data={chart.data}
                              dataKey={chart.yKey}
                              nameKey={chart.xKey}
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={85}
                              label
                            >
                              {chart.data.map((_, i) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#ffffff',
                                borderColor: '#e2e8f0',
                                borderRadius: '12px',
                                color: '#0f172a',
                              }}
                            />
                          </PieChart>
                        ) : (
                          <LineChart data={chart.data}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey={chart.xKey} stroke="#64748b" fontSize={11} />
                            <YAxis stroke="#64748b" fontSize={11} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#ffffff',
                                borderColor: '#e2e8f0',
                                borderRadius: '12px',
                                color: '#0f172a',
                              }}
                            />
                            <Line type="monotone" dataKey={chart.yKey} stroke="#0D9488" strokeWidth={2.5} dot={{ r: 3 }} />
                          </LineChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
