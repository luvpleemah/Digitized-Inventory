import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Toaster, toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Shield, Package, History, LogOut, Plus, Minus, X, Database, TrendingUp, Trash2, FileSpreadsheet, FileText } from 'lucide-react';
import { jwtDecode } from "jwt-decode";

const API = "https://digitized-inventory.onrender.com";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [data, setData] = useState([]);
  const [logs, setLogs] = useState([]);
  const [view, setView] = useState("dashboard");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReg, setIsReg] = useState(false);
  const [mfaStep, setMfaStep] = useState(false);
  const [creds, setCreds] = useState({ e: '', p: '', r: 'staff', otp: '' });
  const [form, setForm] = useState({ sku: '', name: '', stock: 0, reorder: 10 });

  const sync = useCallback(async () => {
    if (!token) return;
    const config = { headers: { Authorization: `Bearer ${token}` } };
    try {
      const decoded = jwtDecode(token); 
      setUser(decoded); // Identity mapping
      const res = await axios.get(`${API}/catalog`, config); setData(res.data);
      if (decoded.role === 'admin') {
        const lRes = await axios.get(`${API}/logs`, config); setLogs(lRes.data);
      }
    } catch (e) { localStorage.clear(); setToken(null); }
  }, [token, view]);

  useEffect(() => { sync(); }, [sync]);

  const handleExport = async (kind, format) => {
    try {
      const res = await axios.get(`${API}/export/${kind}/${format}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });
      const disposition = res.headers['content-disposition'];
      const match = disposition && disposition.match(/filename="?([^"]+)"?/);
      const filename = match ? match[1] : `${kind}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Export ready");
    } catch (err) {
      toast.error("Export failed");
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      if (isReg) {
        if (!mfaStep) { await axios.post(`${API}/request-otp`, { email: creds.e }); setMfaStep(true); toast.success("OTP Sent"); }
        else { await axios.post(`${API}/register`, { email: creds.e, password: creds.p, role: creds.r, otp: creds.otp }); setIsReg(false); setMfaStep(false); toast.success("Registered"); }
      } else {
        const d = new FormData(); d.append('username', creds.e); d.append('password', creds.p);
        const url = creds.otp ? `${API}/token?otp_code=${creds.otp}` : `${API}/token`;
        const r = await axios.post(url, d);
        if (r.status === 200) { setToken(r.data.access_token); localStorage.setItem('token', r.data.access_token); setMfaStep(false); }
      }
    } catch (err) {
      if (err.response?.status === 202) { await axios.post(`${API}/request-otp`, { email: creds.e }); setMfaStep(true); toast.info("MFA Required"); }
      else { toast.error("System Access Denied"); }
    }
  };

  if (!token) return (
    <div className="h-screen bg-slate-900 flex items-center justify-center p-6 text-slate-900 font-sans">
      <Toaster position="top-center" richColors />
      <div className="bg-white p-12 rounded-[3rem] w-full max-w-md shadow-2xl text-center">
        <Database className="mx-auto mb-4 text-blue-600" size={40} />
        <h2 className="text-2xl font-black uppercase mb-8">Digitized Inventory</h2>
        <form onSubmit={handleAuth} className="space-y-4">
          {!mfaStep ? (
            <>
              <input type="email" placeholder="Email" className="w-full p-4 bg-slate-50 border rounded-xl" onChange={e => setCreds({...creds, e: e.target.value})} required />
              <input type="password" placeholder="Password" className="w-full p-4 bg-slate-50 border rounded-xl" onChange={e => setCreds({...creds, p: e.target.value})} required />
              {isReg && (
                <select className="w-full p-4 bg-slate-50 border rounded-xl font-bold" onChange={e => setCreds({...creds, r: e.target.value})}>
                  <option value="staff">Staff</option><option value="manager">Manager</option><option value="supplier">Supplier</option><option value="admin">Admin</option>
                </select>
              )}
            </>
          ) : (
            <input type="text" placeholder="6-DIGIT OTP" className="w-full p-6 border-2 border-blue-500 rounded-xl text-center text-3xl font-bold tracking-widest" onChange={e => setCreds({...creds, otp: e.target.value})} required />
          )}
          <button className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold uppercase">{mfaStep ? "Verify Identity" : "Initialize Link"}</button>
          <button type="button" onClick={() => {setIsReg(!isReg); setMfaStep(false);}} className="text-xs font-bold text-slate-400 block w-full mt-4 underline">{isReg ? "Back" : "Request Access"}</button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">
      <Toaster position="top-right" richColors />
      <aside className="w-72 bg-slate-950 text-white flex flex-col fixed h-full shadow-2xl">
        <div className="p-10 border-b border-white/5 font-black text-xl flex items-center gap-3 italic text-white"><Shield className="text-blue-500" /> DIGITIZED INVENTORY</div>
        <nav className="flex-1 p-6 space-y-4 mt-6">
          <button onClick={() => setView("dashboard")} className={`w-full text-left p-4 rounded-2xl flex gap-4 font-bold transition-all ${view === "dashboard" ? 'bg-blue-600 shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:bg-white/5'}`}><Package/> Catalog</button>
          {user?.role === "admin" && <button onClick={() => setView("logs")} className={`w-full text-left p-4 rounded-2xl flex gap-4 font-bold transition-all ${view === "logs" ? 'bg-blue-600 shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:bg-white/5'}`}><History/> Audit logs</button>}
          {(user?.role === "admin" || user?.role === "manager") && <button onClick={() => setIsModalOpen(true)} className="w-full p-5 rounded-2xl flex items-center justify-center gap-3 font-black text-[10px] uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-400/20 hover:bg-emerald-500 hover:text-white transition-all mt-10"><Plus size={16}/> Register Asset</button>}
        </nav>
        <div className="p-8 border-t border-white/5 bg-slate-950/20">
           <div className="text-[10px] font-black uppercase text-slate-500 mb-1">Clearance Level</div>
           <div className="text-blue-400 font-black uppercase text-xs mb-6 tracking-widest italic">{user?.role}</div>
           <button onClick={() => {localStorage.clear(); window.location.reload();}} className="text-red-400 flex gap-4 font-bold items-center hover:text-red-300 transition-colors"><LogOut size={16}/> EXIT SYSTEM</button>
        </div>
      </aside>

      <main className="ml-72 flex-1 p-16 overflow-y-auto">
        <div className="flex items-end justify-between mb-12">
          <h2 className="text-5xl font-black uppercase tracking-tighter italic text-slate-900">{view}</h2>
          {(view === "dashboard" || view === "logs") && (
            <div className="flex gap-3">
              <button onClick={() => handleExport(view === "dashboard" ? "products" : "logs", "excel")} className="flex items-center gap-2 px-5 py-3 rounded-full bg-white border-2 border-slate-100 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:border-emerald-400 hover:text-emerald-500 transition-all shadow-sm"><FileSpreadsheet size={14}/> Excel</button>
              <button onClick={() => handleExport(view === "dashboard" ? "products" : "logs", "pdf")} className="flex items-center gap-2 px-5 py-3 rounded-full bg-white border-2 border-slate-100 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:border-red-400 hover:text-red-500 transition-all shadow-sm"><FileText size={14}/> PDF</button>
            </div>
          )}
        </div>
        {view === "dashboard" && (
          <div className="space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-slate-900">
                <div className="lg:col-span-2 bg-white p-10 rounded-[3rem] shadow-xl h-80 border border-slate-100">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.map(i => ({ name: i.name, stock: i.stock, r: i.reorder_point }))}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold'}} />
                            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                            <Tooltip cursor={{fill: '#f8fafc'}} />
                            <Bar dataKey="stock" radius={[10, 10, 0, 0]} barSize={40}>
                                {data.map((entry, index) => <Cell key={index} fill={entry.stock <= entry.r ? '#f43f5e' : '#3b82f6'} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="bg-slate-900 p-10 rounded-[3rem] text-white flex flex-col justify-center shadow-2xl relative overflow-hidden border border-white/5">
                    <div className="absolute top-0 right-0 p-6 text-blue-500/10"><TrendingUp size={120} /></div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 font-sans">Fleet count</p>
                    <div className="text-7xl font-black tracking-tighter">{data.length}</div>
                    <p className="text-[10px] font-bold text-emerald-400 mt-6 uppercase tracking-[0.3em]">Status: Secured</p>
                </div>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-xl border overflow-hidden uppercase">
              <table className="w-full text-left font-bold text-xs">
                <thead className="bg-slate-50 border-b text-slate-400">
                  <tr><th className="p-8">Asset Profile</th><th className="p-8 text-center">Volume</th><th className="p-8 text-right">Operations</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {data.map((i, k) => (
                    <tr key={k} className="hover:bg-blue-50/20 transition-all group font-black text-slate-900">
                      <td className="p-8"><div>{i.name}</div><div className="text-[10px] font-mono text-blue-500 mt-1 italic tracking-widest uppercase">{i.sku}</div></td>
                      <td className={`p-8 text-center text-4xl tracking-tighter ${i.stock <= i.reorder_point ? 'text-red-500' : 'text-slate-800'}`}>{i.stock}</td>
                      <td className="p-8 text-right">
                          {user?.role !== 'supplier' && (
                            <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all">
                               <button onClick={() => axios.patch(`${API}/inventory/${i.sku}?change=-1`, {}, {headers:{Authorization:`Bearer ${token}`}}).then(sync)} className="p-2 border-2 rounded-xl text-red-500 hover:bg-red-50 transition-all"><Minus size={14}/></button>
                               <button onClick={() => axios.patch(`${API}/inventory/${i.sku}?change=1`, {}, {headers:{Authorization:`Bearer ${token}`}}).then(sync)} className="p-2 border-2 rounded-xl text-green-500 hover:bg-green-50 transition-all"><Plus size={14}/></button>
                               {user?.role === 'admin' && <button onClick={() => axios.delete(`${API}/products/${i.sku}`, {headers:{Authorization:`Bearer ${token}`}}).then(sync)} className="p-2 border-2 rounded-xl text-slate-300 ml-4 hover:bg-slate-900 hover:text-white transition-all"><Trash2 size={14}/></button>}
                            </div>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {view === "logs" && (
          <div className="bg-slate-900 p-12 rounded-[3rem] text-white space-y-4 font-mono text-xs shadow-2xl uppercase tracking-widest">
            {logs.map((l, i) => <div key={i} className="opacity-70 border-b border-white/5 pb-3 flex justify-between"><span>[{l.timestamp}] {l.actor} | {l.action} {l.sku}</span><span className="text-blue-500 font-bold italic">Verified</span></div>)}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-6 z-50 text-slate-900 font-sans">
          <div className="bg-white p-12 rounded-[4rem] w-full max-w-xl shadow-2xl">
            <h3 className="font-black text-2xl mb-10 uppercase tracking-tighter italic border-b pb-4">Register new Asset</h3>
            <form onSubmit={async (e) => {e.preventDefault(); await axios.post(`${API}/products`, form, {headers:{Authorization: `Bearer ${token}`}}); setIsModalOpen(false); sync(); toast.success("Ledger Updated"); }} className="space-y-6">
              <input placeholder="SKU / Serial No." className="w-full p-5 bg-slate-50 border-none rounded-2xl font-bold uppercase focus:ring-2 focus:ring-blue-500" onChange={e => setForm({...form, sku: e.target.value})} required />
              <input placeholder="Hardware Model Label" className="w-full p-5 bg-slate-50 border-none rounded-2xl font-bold uppercase focus:ring-2 focus:ring-blue-500" onChange={e => setForm({...form, name: e.target.value})} required />
              <div className="flex gap-4">
                <input placeholder="Opening Volume" type="number" className="w-1/2 p-5 bg-slate-50 border rounded-2xl font-bold" onChange={e => setForm({...form, stock: e.target.value})} required />
                <input placeholder="Alert Threshold" type="number" className="w-1/2 p-5 bg-slate-50 border rounded-2xl font-bold" onChange={e => setForm({...form, reorder: e.target.value})} required />
              </div>
              <button className="w-full bg-slate-900 text-white py-5 rounded-3xl font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-xl active:scale-95">Commit to ledger</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}