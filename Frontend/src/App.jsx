import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { 
  Shield, Package, History, LogOut, Plus, Minus, X, Database, Search, AlertTriangle, CheckCircle2, TrendingUp
} from 'lucide-react';
import { jwtDecode } from "jwt-decode";

const API = "http://127.0.0.1:8000";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [authForm, setAuthForm] = useState({ e: '', p: '', r: 'staff', otp: '' });
  const [inventory, setInventory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [view, setView] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pForm, setPForm] = useState({ sku: '', name: '', category: '', price: 0, stock: 0, reorder: 10 });

  const sync = useCallback(async () => {
    if (!token) return;
    const config = { headers: { Authorization: `Bearer ${token}` } };
    try {
      const decoded = jwtDecode(token); setUser(decoded);
      const res = await axios.get(`${API}/catalog`, config); setInventory(res.data);
      if (decoded.role === 'admin') {
        const l = await axios.get(`${API}/logs`, config); setLogs(l.data);
      }
    } catch (e) { if (e.response?.status === 401) setToken(null); }
  }, [token]);

  useEffect(() => { sync(); }, [sync]);

  const requestOtp = async (e) => {
    e.preventDefault();
    try { await axios.post(`${API}/request-otp`, { email: authForm.e }); setOtpSent(true); toast.success("OTP sent to terminal"); }
    catch (e) { toast.error("OTP request failed"); }
  };

  const finalizeReg = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/register`, { email: authForm.e, password: authForm.p, role: authForm.r, otp: authForm.otp });
      toast.success("Verified. You can now login."); setIsRegistering(false); setOtpSent(false);
    } catch (e) { toast.error("Invalid Code or Identity Violation"); }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const d = new FormData(); d.append('username', authForm.e); d.append('password', authForm.p);
    try {
      const r = await axios.post(`${API}/token`, d);
      localStorage.setItem('token', r.data.access_token); setToken(r.data.access_token);
      toast.success("B2B Session Initialized");
    } catch (e) { toast.error("Unauthorized Access"); }
  };

  const adjust = async (sku, n) => {
    await axios.patch(`${API}/inventory/${sku}?change=${n}`, {}, { headers: { Authorization: `Bearer ${token}` } });
    sync();
  };

  if (!token) return (
    <div className="h-screen bg-slate-950 flex items-center justify-center p-6 selection:bg-blue-500/30">
      <Toaster position="top-center" richColors />
      <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden border border-white/10">
        <div className="bg-slate-900 p-10 text-center text-white border-b border-white/5">
          <Database className="mx-auto mb-4 text-blue-500" size={40} />
          <h2 className="text-2xl font-black uppercase tracking-tighter">Digitized Inventory</h2>
        </div>
        <form onSubmit={isRegistering ? (otpSent ? finalizeReg : requestOtp) : handleLogin} className="p-10 space-y-4">
          {!otpSent && <input type="email" placeholder="Operator Email" className="w-full px-6 py-4 bg-slate-50 border rounded-2xl outline-none font-bold" onChange={e => setAuthForm({...authForm, e: e.target.value})} required />}
          {isRegistering && !otpSent && (
            <>
              <input type="password" placeholder="Passkey" className="w-full px-6 py-4 bg-slate-50 border rounded-2xl outline-none font-bold" onChange={e => setAuthForm({...authForm, p: e.target.value})} required />
              <select className="w-full px-6 py-4 bg-slate-50 border rounded-2xl font-bold" onChange={e => setAuthForm({...authForm, r: e.target.value})}>
                <option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option>
              </select>
            </>
          )}
          {!isRegistering && <input type="password" placeholder="Passkey" className="w-full px-6 py-4 bg-slate-50 border rounded-2xl outline-none font-bold" onChange={e => setAuthForm({...authForm, p: e.target.value})} required />}
          {otpSent && <input type="text" placeholder="OTP CODE" className="w-full px-6 py-4 bg-slate-50 border-2 border-blue-500 rounded-2xl text-center text-2xl font-black tracking-widest" onChange={e => setAuthForm({...authForm, otp: e.target.value})} required />}
          <button className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-blue-600 transition-all">
            {isRegistering ? (otpSent ? "Verify Identity" : "Request Access") : "Initialize Link"}
          </button>
          <button type="button" onClick={() => {setIsRegistering(!isRegistering); setOtpSent(false);}} className="w-full text-slate-400 text-[10px] font-black uppercase tracking-widest hover:text-blue-500">
            {isRegistering ? "Return to Login" : "New User? Register"}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">
      <Toaster position="top-right" richColors />
      <aside className="w-80 bg-slate-900 text-white flex flex-col fixed h-full shadow-2xl z-50">
        <div className="p-10 border-b border-white/5 font-black text-2xl flex items-center gap-4 italic">
          <Shield className="text-blue-500" size={32} /> <div className="leading-tight uppercase tracking-tighter">Digitized<br/><span className="text-blue-500">Inventory</span></div>
        </div>
        <nav className="flex-1 p-6 space-y-4 mt-6 text-sm">
          <button onClick={() => setView("dashboard")} className={`w-full text-left p-4 rounded-2xl flex gap-4 font-bold transition-all ${view === "dashboard" ? 'bg-blue-600 shadow-lg' : 'text-slate-400 hover:bg-white/5'}`}><Package/> Catalog</button>
          {user?.role === "admin" && <button onClick={() => setView("logs")} className={`w-full text-left p-4 rounded-2xl flex gap-4 font-bold transition-all ${view === "logs" ? 'bg-blue-600 shadow-lg' : 'text-slate-400 hover:bg-white/5'}`}><History/> Audit Ledger</button>}
          {(user?.role === "admin" || user?.role === "manager") && (
            <button onClick={() => setIsModalOpen(true)} className="w-full p-5 rounded-2xl flex items-center justify-center gap-3 font-black text-[10px] uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-400/20 hover:bg-emerald-500 hover:text-white mt-10 transition-all"><Plus size={16}/> Register Asset</button>
          )}
        </nav>
        <div className="p-8 border-t border-white/5 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
           Role: <span className="text-blue-400">{user?.role}</span>
           <button onClick={() => {localStorage.clear(); window.location.reload()}} className="block mt-4 text-red-400 hover:text-red-300 transition-colors"><LogOut size={16}/></button>
        </div>
      </aside>

      <main className="ml-80 flex-1 p-16 overflow-y-auto">
        <header className="flex justify-between items-center mb-16">
          <h2 className="text-5xl font-black uppercase tracking-tighter">{view}</h2>
          <div className="relative w-80">
            <Search className="absolute left-4 top-3.5 text-slate-300" size={18} />
            <input type="text" placeholder="Global SKU find..." className="w-full pl-12 pr-6 py-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm outline-none font-bold text-sm" onChange={e => setSearch(e.target.value)} />
          </div>
        </header>

        {view === "dashboard" && (
          <div className="space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={inventory.map(i => ({ name: i.name, stock: i.stock, r: i.reorder_point }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold'}} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                    <Tooltip cursor={{fill: '#f8fafc'}} />
                    <Bar dataKey="stock" radius={[10, 10, 0, 0]} barSize={40}>
                      {inventory.map((entry, index) => <Cell key={index} fill={entry.stock <= entry.reorder_point ? '#f43f5e' : '#3b82f6'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white flex flex-col justify-center shadow-2xl">
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Fleet Pulse</p>
                 <div className="text-6xl font-black tracking-tighter">{inventory.length}</div>
                 <div className="mt-4 flex gap-2 items-center text-xs text-blue-400 font-bold uppercase"><TrendingUp size={16}/> System Health: 100%</div>
              </div>
            </div>

            <div className="bg-white rounded-[3rem] shadow-2xl border border-slate-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b text-[10px] uppercase font-black text-slate-400 tracking-widest">
                  <tr><th className="px-10 py-6">Asset Info</th><th className="px-10 py-6 text-center">In Stock</th><th className="px-10 py-6 text-right">Ops</th></tr>
                </thead>
                <tbody className="divide-y">
                  {inventory.filter(i => i.name.toLowerCase().includes(search.toLowerCase())).map((i, k) => (
                    <tr key={k} className="hover:bg-blue-50/20 transition-all">
                      <td className="px-10 py-8"><div className="font-black text-xl">{i.name}</div><div className="text-[10px] font-bold text-blue-500 uppercase tracking-widest">{i.sku}</div></td>
                      <td className="px-10 py-8 text-center text-3xl font-black tracking-tighter">{i.stock}</td>
                      <td className="px-10 py-8 text-right">
                        {user?.role !== 'supplier' && (
                          <div className="flex justify-end gap-3">
                            <button onClick={() => adjust(i.sku, -1)} className="p-3 border rounded-xl hover:bg-red-50 text-red-500 shadow-sm"><Minus size={16}/></button>
                            <button onClick={() => adjust(i.sku, 1)} className="p-3 border rounded-xl hover:bg-green-50 text-green-500 shadow-sm"><Plus size={16}/></button>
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
          <div className="bg-slate-900 rounded-[3rem] p-12 text-white shadow-2xl space-y-6">
             {logs.map((l, i) => (
               <div key={i} className="flex justify-between items-center p-6 bg-white/5 rounded-2xl border border-white/5">
                 <div><div className="text-blue-400 font-mono text-xs font-bold uppercase">{l.timestamp}</div><div className="font-bold text-slate-200 uppercase tracking-widest text-xs mt-1">{l.actor}: {l.action} {l.quantity}</div></div>
                 <div className="text-[10px] font-black text-slate-600 tracking-widest">VERIFIED_LOG</div>
               </div>
             ))}
          </div>
        )}
      </main>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-[100] p-6">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-12 rounded-[3.5rem] w-full max-w-xl shadow-2xl">
               <div className="flex justify-between items-center mb-10"><h3 className="text-2xl font-black uppercase tracking-tighter">Register Asset</h3><button onClick={() => setIsModalOpen(false)}><X /></button></div>
               <form onSubmit={async (e) => { e.preventDefault(); await axios.post(`${API}/products`, pForm, { headers: { Authorization: `Bearer ${token}` } }); setIsModalOpen(false); sync(); toast.success("Asset Committed"); }} className="grid grid-cols-2 gap-6">
                 <input className="col-span-2 p-4 bg-slate-50 border rounded-2xl font-bold" placeholder="SKU" onChange={e => setPForm({...pForm, sku: e.target.value})} required />
                 <input className="col-span-2 p-4 bg-slate-50 border rounded-2xl font-bold" placeholder="Model Name" onChange={e => setPForm({...pForm, name: e.target.value})} required />
                 <input className="p-4 bg-slate-50 border rounded-2xl font-bold" placeholder="Initial Stock" type="number" onChange={e => setPForm({...pForm, stock: e.target.value})} required />
                 <input className="p-4 bg-slate-50 border rounded-2xl font-bold" placeholder="Reorder Point" type="number" onChange={e => setPForm({...pForm, reorder: e.target.value})} required />
                 <button className="col-span-2 bg-slate-900 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-xl shadow-blue-200 mt-4">Confirm to Database</button>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}