import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Package,
  Sparkles,
  Bot,
  Shield,
  LogOut,
  Plus,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  Search,
  RefreshCw,
  Layers,
  X,
  FileSpreadsheet,
  Command,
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
import { apiFetch, downloadWithAuth, User, Product, AuditLog, getToken } from './api';
import { LoginView } from './components/LoginView';
import { PromptCenter } from './components/PromptCenter';
import { AgentMcpPortal } from './components/AgentMcpPortal';

type Tab = 'overview' | 'inventory' | 'prompt' | 'agent' | 'rbac';

const CHART_COLORS = ['#4F46E5', '#0D9488', '#D97706', '#E11D48'];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  // Slide-over drawer & modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadType, setUploadType] = useState<'inventory' | 'sales'>('inventory');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [newProduct, setNewProduct] = useState({
    sku: '',
    name: '',
    category: 'Footwear',
    sub_category: 'Lifestyle',
    price: 120,
    cost: 42,
    stock_quantity: 30,
    reorder_point: 15,
    warehouse: 'US-WEST-01',
  });

  const showToast = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 4500);
  };

  const loadData = useCallback(async () => {
    if (!getToken()) return;
    try {
      const [prodRes, ovRes] = await Promise.all([
        apiFetch<{ products: Product[] }>('/api/products'),
        apiFetch<any>('/api/analytics/overview'),
      ]);
      setProducts(prodRes.products);
      setOverview(ovRes);

      setSelectedProduct((prev) =>
        prev ? prodRes.products.find((p) => p.sku === prev.sku) || null : null
      );

      try {
        const auditRes = await apiFetch<{ logs: AuditLog[] }>('/api/audit-logs?limit=40');
        setAuditLogs(auditRes.logs);
      } catch {
        // Ignore if role lacks audit:read
      }
    } catch (err) {
      showToast(false, (err as Error).message);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('prompt');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch<{ actor: User }>('/api/auth/me')
      .then((res) => {
        setUser(res.actor);
        loadData();
      })
      .catch(() => {
        localStorage.removeItem('nike_admin_token');
      })
      .finally(() => setAuthChecked(true));
  }, [loadData]);

  const handleLogout = () => {
    localStorage.removeItem('nike_admin_token');
    setUser(null);
  };

  const canWrite = user?.role === 'admin' || user?.role === 'inventory_manager';
  const canDelete = user?.role === 'admin';

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/products', {
        method: 'POST',
        body: JSON.stringify(newProduct),
      });
      showToast(true, `Created ${newProduct.sku}`);
      setShowAddModal(false);
      setNewProduct({
        sku: '',
        name: '',
        category: 'Footwear',
        sub_category: 'Lifestyle',
        price: 120,
        cost: 42,
        stock_quantity: 30,
        reorder_point: 15,
        warehouse: 'US-WEST-01',
      });
      loadData();
    } catch (err) {
      showToast(false, (err as Error).message);
    }
  };

  const handleAdjustStock = async (sku: string, delta: number) => {
    try {
      await apiFetch(`/api/products/${encodeURIComponent(sku)}/adjust-stock`, {
        method: 'POST',
        body: JSON.stringify({ delta }),
      });
      showToast(true, `Updated stock for ${sku}`);
      loadData();
    } catch (err) {
      showToast(false, (err as Error).message);
    }
  };

  const handleDeleteProduct = async (sku: string) => {
    try {
      await apiFetch(`/api/products/${encodeURIComponent(sku)}`, { method: 'DELETE' });
      showToast(true, `Deleted ${sku}`);
      setSelectedProduct(null);
      loadData();
    } catch (err) {
      showToast(false, (err as Error).message);
    }
  };

  const handleExcelUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    const fd = new FormData();
    fd.append('file', uploadFile);
    fd.append('type', uploadType);
    try {
      const res = await apiFetch<{ inserted: number; updated: number }>(`/api/excel/upload?type=${uploadType}`, {
        method: 'POST',
        body: fd,
      });
      showToast(true, `Uploaded ${uploadFile.name}: ${res.inserted} inserted, ${res.updated} updated.`);
      setShowUploadModal(false);
      setUploadFile(null);
      loadData();
    } catch (err) {
      showToast(false, (err as Error).message);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-slate-500 text-sm">
        Loading Studio Ops...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLogin={(_token, loggedInUser) => {
          setUser(loggedInUser);
          loadData();
        }}
      />
    );
  }

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesCat && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-slate-900 flex flex-col">
      {/* Top Sticky Glass Navigation */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-slate-950 text-white flex items-center justify-center shadow-xs">
              <Layers className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-bold text-slate-900 leading-none">Nike Studio Ops</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Agentic Inventory Admin</div>
            </div>
          </div>

          {/* Center Segmented Nav */}
          <nav className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 overflow-x-auto">
            {[
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'inventory', label: 'Catalog & Excel', icon: Package },
              { id: 'prompt', label: 'Prompt Studio', icon: Sparkles },
              { id: 'agent', label: 'Agent & MCP', icon: Bot },
              { id: 'rbac', label: 'RBAC & Logs', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as Tab)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions & Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setActiveTab('prompt')}
              title="Open Prompt Studio (Ctrl+K)"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 text-xs font-medium transition cursor-pointer"
            >
              <Command className="w-3 h-3" />
              <span>K</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-800 leading-none">{user.name.split(' (')[0]}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 mt-0.5">
                  {user.role}
                </div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {/* Page Header & Quick Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {activeTab === 'overview' && 'Executive Inventory & Sales Overview'}
              {activeTab === 'inventory' && 'Catalog, Stock & Excel Pipelines'}
              {activeTab === 'prompt' && 'Prompt-Ready CRUD & Dashboards'}
              {activeTab === 'agent' && 'Agent-Ready JSON Portal & MCP Server'}
              {activeTab === 'rbac' && 'RBAC Policy Matrix & Audit Trail'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Nike D2C Admin Workspace · Strict Human &amp; AI Agent RBAC
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>
            <button
              onClick={() => downloadWithAuth('/api/excel/export/inventory?format=xlsx', 'nike_inventory_export.xlsx')}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-600" />
              <span>Export .xlsx</span>
            </button>
            {canWrite && (
              <button
                onClick={() => setShowUploadModal(true)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Excel/CSV</span>
              </button>
            )}
          </div>
        </div>

        {toast && (
          <div
            className={`mb-5 p-3.5 rounded-2xl border text-xs font-semibold ${
              toast.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && overview && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <div className="text-xs font-medium text-slate-500">Active SKUs</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{overview.kpis.total_skus}</div>
                <div className="text-[11px] text-slate-400 mt-1">{overview.kpis.total_units} units in stock</div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <div className="text-xs font-medium text-slate-500">Inventory Retail Value</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  ${Number(overview.kpis.inventory_retail_value).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Cost basis: ${Number(overview.kpis.inventory_cost_value).toLocaleString()}
                </div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <div className="text-xs font-medium text-slate-500">D2C Revenue (30d)</div>
                <div className="text-2xl font-bold text-teal-600 mt-1">
                  ${Number(overview.kpis.total_revenue).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {overview.kpis.total_orders} orders · {overview.kpis.total_units_sold} units
                </div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <div className="text-xs font-medium text-slate-500">Stock Alerts</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">
                  {Number(overview.kpis.low_stock_count) + Number(overview.kpis.out_of_stock_count)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {overview.kpis.out_of_stock_count} out of stock · {overview.kpis.low_stock_count} low
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <h3 className="text-sm font-bold text-slate-800 mb-4">Inventory Valuation by Category ($)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.byCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" stroke="#64748b" fontSize={11} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px' }}
                      />
                      <Bar dataKey="stock_value" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
                <h3 className="text-sm font-bold text-slate-800 mb-4">Revenue by D2C Channel</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={overview.salesByChannel}
                        dataKey="revenue"
                        nameKey="channel"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={85}
                        label
                      >
                        {overview.salesByChannel.map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-800 mb-4">Daily Revenue Trend</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overview.dailySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px' }}
                    />
                    <Line type="monotone" dataKey="revenue" stroke="#0D9488" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Low Stock Table */}
            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">Priority Restock Alerts</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">SKU</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Warehouse</th>
                      <th className="px-4 py-3 font-semibold">Stock</th>
                      <th className="px-4 py-3 font-semibold">Reorder Pt</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.lowStockItems.map((item: any) => (
                      <tr key={item.sku} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 font-mono font-semibold text-indigo-600">{item.sku}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
                        <td className="px-4 py-2.5 text-slate-500">{item.warehouse}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{item.stock_quantity}</td>
                        <td className="px-4 py-2.5 text-slate-500">{item.reorder_point}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                              item.status === 'out_of_stock'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {item.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY TAB */}
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search SKU or name..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
                >
                  <option value="all">All Categories</option>
                  <option value="Footwear">Footwear</option>
                  <option value="Apparel">Apparel</option>
                  <option value="Accessories">Accessories</option>
                  <option value="Equipment">Equipment</option>
                </select>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Healthy' },
                    { id: 'low_stock', label: 'Low' },
                    { id: 'out_of_stock', label: 'Out' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setStatusFilter(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                        statusFilter === s.id ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadWithAuth('/api/excel/export/sales?format=csv', 'nike_sales_export.csv')}
                  className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Sales CSV</span>
                </button>
                {canWrite && (
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Product</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">SKU</th>
                      <th className="px-4 py-3 font-semibold">Product Name</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Price</th>
                      <th className="px-4 py-3 font-semibold">Stock</th>
                      <th className="px-4 py-3 font-semibold">Warehouse</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((p) => (
                      <tr
                        key={p.sku}
                        onClick={() => setSelectedProduct(p)}
                        className="hover:bg-indigo-50/40 transition cursor-pointer"
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-indigo-600">{p.sku}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{p.name}</td>
                        <td className="px-4 py-3 text-slate-600">{p.category}</td>
                        <td className="px-4 py-3 font-medium text-slate-800">${p.price.toFixed(2)}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{p.stock_quantity}</td>
                        <td className="px-4 py-3 text-slate-500">{p.warehouse}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                              p.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : p.status === 'low_stock'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {p.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canWrite && (
                            <>
                              <button
                                onClick={() => handleAdjustStock(p.sku, 10)}
                                className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 cursor-pointer"
                              >
                                +10
                              </button>
                              <button
                                onClick={() => handleAdjustStock(p.sku, -5)}
                                className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold border border-amber-200 cursor-pointer"
                              >
                                -5
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteProduct(p.sku)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer inline-flex items-center"
                              title="Delete Product (Admin Only)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PROMPT STUDIO TAB */}
        {activeTab === 'prompt' && (
          <PromptCenter onDataMutated={loadData} onOpenUploadModal={() => setShowUploadModal(true)} />
        )}

        {/* AGENT & MCP TAB */}
        {activeTab === 'agent' && <AgentMcpPortal onDataMutated={loadData} />}

        {/* RBAC & AUDIT LOGS TAB */}
        {activeTab === 'rbac' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">RBAC Roles &amp; Permissions Matrix</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Actor Type</th>
                      <th className="px-4 py-2.5 font-semibold">Role</th>
                      <th className="px-4 py-2.5 font-semibold">Granted Scopes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-4 py-2.5">Human</td>
                      <td className="px-4 py-2.5 text-indigo-700 font-bold">admin</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">* (Full Access + Delete + RBAC)</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">Human</td>
                      <td className="px-4 py-2.5 text-teal-700 font-bold">inventory_manager</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        catalog:read/write, inventory:read/write, excel:upload/download, prompt:execute
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">Human</td>
                      <td className="px-4 py-2.5 text-amber-700 font-bold">analyst</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        catalog:read, inventory:read, sales:read, excel:download, prompt:read
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">AI Agent</td>
                      <td className="px-4 py-2.5 text-amber-700 font-bold">agent_readonly</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">catalog:read, inventory:read, sales:read</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">AI Agent</td>
                      <td className="px-4 py-2.5 text-teal-700 font-bold">agent_manager</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        catalog:read/write, inventory:read/write, sales:read, prompt:execute
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">AI Agent</td>
                      <td className="px-4 py-2.5 text-indigo-700 font-bold">agent_admin</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">* (Full Agent &amp; MCP Access)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Recent Audit Logs (Human &amp; AI Agent Actions)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Time</th>
                      <th className="px-4 py-2.5 font-semibold">Actor</th>
                      <th className="px-4 py-2.5 font-semibold">Role</th>
                      <th className="px-4 py-2.5 font-semibold">Action</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{log.created_at}</td>
                        <td className="px-4 py-2 text-slate-900 font-medium">
                          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 mr-1.5">
                            {log.actor_type}
                          </span>
                          {log.actor_id}
                        </td>
                        <td className="px-4 py-2 text-slate-600">{log.actor_role}</td>
                        <td className="px-4 py-2 font-mono text-indigo-700 font-medium">{log.action}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] uppercase font-semibold ${
                              log.status === 'success'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-slate-500 max-w-xs truncate">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Slide-Over Product Inspector Drawer */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] flex justify-end z-40" onClick={() => setSelectedProduct(null)}>
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[11px] font-mono font-semibold text-indigo-600">{selectedProduct.sku}</span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">{selectedProduct.name}</h3>
                </div>
                <button onClick={() => setSelectedProduct(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Category</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedProduct.category} · {selectedProduct.sub_category}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Warehouse</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedProduct.warehouse}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Retail Price / Cost</div>
                  <div className="font-semibold text-slate-900 mt-0.5">${selectedProduct.price} / ${selectedProduct.cost}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Stock / Reorder Pt</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedProduct.stock_quantity} / {selectedProduct.reorder_point}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Colorway</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedProduct.colorway}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-400">Size Range</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedProduct.size_range}</div>
                </div>
              </div>

              {canWrite && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700 mb-2">Quick Stock Adjustment</div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAdjustStock(selectedProduct.sku, 25)}
                      className="flex-1 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold cursor-pointer"
                    >
                      +25 Units
                    </button>
                    <button
                      onClick={() => handleAdjustStock(selectedProduct.sku, -10)}
                      className="flex-1 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-semibold cursor-pointer"
                    >
                      -10 Units
                    </button>
                  </div>
                </div>
              )}
            </div>

            {canDelete && (
              <button
                onClick={() => handleDeleteProduct(selectedProduct.sku)}
                className="w-full mt-6 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete SKU Permanently</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateProduct}
            className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Add Nike Product</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="SKU (e.g. NKE-NEW-01)"
                value={newProduct.sku}
                onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <select
                value={newProduct.category}
                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                <option value="Footwear">Footwear</option>
                <option value="Apparel">Apparel</option>
                <option value="Accessories">Accessories</option>
                <option value="Equipment">Equipment</option>
              </select>
            </div>
            <input
              required
              placeholder="Product Name"
              value={newProduct.name}
              onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-semibold text-slate-500">Price ($)</label>
                <input
                  type="number"
                  required
                  value={newProduct.price}
                  onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-500">Stock</label>
                <input
                  type="number"
                  required
                  value={newProduct.stock_quantity}
                  onChange={(e) => setNewProduct({ ...newProduct, stock_quantity: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-500">Warehouse</label>
                <input
                  value={newProduct.warehouse}
                  onChange={(e) => setNewProduct({ ...newProduct, warehouse: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Excel/CSV Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleExcelUpload}
            className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Import Inventory or Sales (.xlsx / .csv)</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Dataset Type</label>
              <select
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value as 'inventory' | 'sales')}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                <option value="inventory">Inventory Catalog (Bulk Upsert)</option>
                <option value="sales">Sales Orders</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Select .xlsx or .csv file</label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                required
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer"
              >
                Upload &amp; Process
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
