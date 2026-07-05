import React, { useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, IndianRupee, Plus, Play, Pencil, Trash2, Video, KeyRound, Wallet, ReceiptText, FilePlus2, Check, X as XIcon, Save, Eye, EyeOff, Copy, Download, Upload, FileText as FileIcon, ExternalLink, Sparkles } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import MonthYearFilter from '../components/MonthYearFilter';
import CorrectionNotesDialog from '../components/CorrectionNotesDialog';
import { clients, getClientById, getVideosByClient, getExpensesByClient, getBillsByClient, videos as ALL_VIDEOS, expenses as ALL_EXP, bills as ALL_BILLS, categories as CATS, MONTH_LABEL, persist, uid, nextInvoiceNo, apiCreateVideo, apiUpdateVideo, apiDeleteVideo, apiUpdateClient, apiUpsertBill, apiUpdateBill, apiDeleteBill, apiSendBill, apiCreateExpense, apiUpdateExpense, apiDeleteExpense, apiAddCategory, apiDeleteCategory, refetchLive, useStoreVersion } from '../lib/store';
import useLiveRefresh from '../hooks/useLiveRefresh';
import { uploadFile, absoluteUrl, downloadUrl } from '../lib/api';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog';

const TABS = [
  { key: 'videos',   label: 'Videos',       icon: Video },
  { key: 'expenses', label: 'Expenses',     icon: Wallet },
  { key: 'billing',  label: 'Billing',      icon: ReceiptText },
  { key: 'access',   label: 'Access',       icon: KeyRound },
];

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const client = getClientById(id);
  const [tab, setTab] = useState('videos');
  const [filter, setFilter] = useState(() => { const d = new Date(); return { month: d.getMonth() + 1, year: d.getFullYear() }; });
  const [tick, setTick] = useState(0);
  const storeV = useStoreVersion();
  useLiveRefresh(15000);

  const inMonth = React.useCallback((y, m) => (filter.month === 0 ? y === filter.year : y === filter.year && m === filter.month), [filter]);
  const vList  = useMemo(() => client ? getVideosByClient(client.id).filter((v) => inMonth(v.year, v.month)) : [],   [client, filter, tick, inMonth, storeV]);
  const eList  = useMemo(() => client ? getExpensesByClient(client.id).filter((e) => inMonth(e.year, e.month)) : [], [client, filter, tick, inMonth, storeV]);
  const bList  = useMemo(() => client ? getBillsByClient(client.id).filter((b) => inMonth(b.year, b.month)) : [],    [client, filter, tick, inMonth, storeV]);

  const totals = useMemo(() => {
    // Earned = sum of Approved+Posted video amounts for the month (billable work done)
    const earned = vList
      .filter((v) => ['Approved', 'Posted'].includes(v.client_status))
      .reduce((a, v) => a + Number(v.amount || 0), 0);
    // Billed / Paid / Outstanding — from actual bills for the month
    const billed = bList.reduce((a, b) => a + Number(b.total_amount || 0), 0);
    const paid   = bList.filter((b) => b.status === 'Paid').reduce((a, b) => a + Number(b.total_amount || 0), 0);
    const outstanding = Math.max(0, billed - paid);
    return { count: vList.length, earned, billed, paid, outstanding };
  }, [vList, bList]);

  const refresh = () => { persist(); setTick((n) => n + 1); };

  if (!client) {
    return <div className="p-8 text-center text-[#7c9394]">Client not found. <Link className="text-[#2dd4bf]" to="/admin/clients">Back to clients</Link></div>;
  }

  return (
    <div className="space-y-6 max-w-[1400px]">
      <button onClick={() => navigate('/admin/clients')} className="inline-flex items-center gap-2 text-sm text-[#a8bcbd] hover:text-[#e6f7f6]">
        <ArrowLeft className="w-4 h-4" /> Back to Clients
      </button>

      <div className="relative rounded-xl border border-[#152223] bg-[#0a1112] p-6 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-40 bg-[radial-gradient(circle_at_top_left,rgba(45,212,191,0.08),transparent_50%)]" />
        <div className="relative flex flex-col md:flex-row md:items-center gap-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0f3a37] to-[#0d2a28] border border-[#1e3a3b] flex items-center justify-center overflow-hidden">
            {client.logo_url ? (
              <img src={client.logo_url} alt={client.name} className="w-full h-full object-contain p-1.5" />
            ) : (
              <span className="text-2xl text-[#5eead4] font-semibold">{client.name.slice(0,1)}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-[#e6f7f6]">{client.name}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#a8bcbd]">
              <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#6b8788]" />{client.phone || '—'}</span>
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#6b8788]" />{client.email || '—'}</span>
              <span className="inline-flex items-center gap-1.5"><IndianRupee className="w-3.5 h-3.5 text-[#6b8788]" />{client.monthlyFee.toLocaleString()} / month</span>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatMini label="Videos"      value={totals.count} />
            <StatMini label="Earned"      value={`₹${totals.earned.toLocaleString()}`}      tone="teal" />
            <StatMini label="Billed"      value={`₹${totals.billed.toLocaleString()}`} />
            <StatMini label="Paid"        value={`₹${totals.paid.toLocaleString()}`}        tone="green" />
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="inline-flex bg-[#0a1112] border border-[#243334] rounded-lg p-1 overflow-x-auto">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-md text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === t.key ? 'bg-[#0f2020] text-[#5eead4] border border-[#1e3a3b]' : 'text-[#a8bcbd] hover:text-[#e6f7f6]'
              }`}>
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
        <MonthYearFilter month={filter.month} year={filter.year} onChange={setFilter} />
      </div>

      {tab === 'videos'   && <VideosTab   client={client} videos={vList} refresh={refresh} filter={filter} />}
      {tab === 'expenses' && <ExpensesTab client={client} videos={vList} expenses={eList} bills={bList} totals={totals} refresh={refresh} filter={filter} />}
      {tab === 'billing'  && <BillingTab  client={client} videos={vList} expenses={eList} bills={bList} refresh={refresh} filter={filter} />}
      {tab === 'access'   && <AccessTab   client={client} refresh={refresh} />}
    </div>
  );
}

function StatMini({ label, value, tone = 'default' }) {
  const color = tone === 'green' ? 'text-[#4ade80]' : tone === 'amber' ? 'text-[#fbbf24]' : tone === 'teal' ? 'text-[#5eead4]' : 'text-[#e6f7f6]';
  return (
    <div className="px-4 py-2 rounded-lg bg-[#0f1819] border border-[#243334] min-w-[110px]">
      <div className="text-[10px] uppercase text-[#6b8788] tracking-wider">{label}</div>
      <div className={`text-lg font-semibold ${color}`}>{value}</div>
    </div>
  );
}

/* -------------------------- VIDEOS TAB -------------------------- */
function VideosTab({ client, videos, refresh, filter }) {
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [postedEdit, setPostedEdit] = useState({ id: null, value: '' });
  const [notesFor, setNotesFor] = useState(null);

  const remove = (v) => {
    const i = ALL_VIDEOS.findIndex((x) => x.id === v.id);
    if (i >= 0) { ALL_VIDEOS.splice(i, 1); refresh(); toast.success('Video removed'); }
  };

  const savePosted = (v) => {
    v.posted_date = postedEdit.value || null;
    if (v.posted_date) { v.client_status = 'Posted'; v.client_locked = true; }
    setPostedEdit({ id: null, value: '' });
    refresh();
    toast.success('Posted date updated');
  };

  const markCorrectionsUpdated = (v) => {
    v.editor_status = 'Corrections Updated';
    // Reset client_status so it moves back into the review queue
    v.client_status = null;
    refresh();
    toast.success('Sent to client for correction approval');
  };

  const displayLabel = filter.month === 0 ? `${filter.year}` : `${MONTH_LABEL[filter.month-1]} ${filter.year}`;

  return (
    <>
      <div className="flex justify-end -mt-2">
        <button onClick={() => setAddOpen(true)} data-testid="add-item-btn" className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">
          <Plus className="w-4 h-4" /> Add
        </button>
      </div>

      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#152223]">
          <h3 className="text-base font-semibold text-[#e6f7f6] flex items-center gap-2"><Video className="w-4 h-4 text-[#2dd4bf]" /> Videos — {displayLabel}</h3>
          <p className="text-xs text-[#6b8788] mt-0.5">All items worked on during this period</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0d1516] text-[11px] uppercase tracking-wider text-[#6b8788]">
              <tr>
                <th className="text-left px-4 py-3 font-medium w-10">#</th>
                <th className="text-left px-4 py-3 font-medium">Name</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium">Duration</th>
                <th className="text-left px-4 py-3 font-medium">Ver</th>
                <th className="text-left px-4 py-3 font-medium">File</th>
                <th className="text-left px-4 py-3 font-medium">Editor</th>
                <th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Posted Date</th>
                <th className="text-right px-4 py-3 font-medium">Amount</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152223]">
              {videos.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-10 text-center text-[#6b8788]">No items in this period.</td></tr>
              ) : videos.map((v, idx) => (
                <tr key={v.id} className="ev-row">
                  <td className="px-4 py-3 text-[#6b8788]">{idx + 1}</td>
                  <td className="px-4 py-3 text-[#e6f7f6]">{v.name}</td>
                  <td className="px-4 py-3 text-[#a8bcbd]">{v.category}</td>
                  <td className="px-4 py-3 text-[#a8bcbd] tabular-nums">{v.duration}</td>
                  <td className="px-4 py-3"><span className="text-[11px] px-1.5 py-0.5 rounded border border-[#243334] bg-[#0f1819] text-[#a8bcbd] font-mono">{v.version}</span></td>
                  <td className="px-4 py-3">
                    {v.file_url ? (
                      <a href={absoluteUrl(v.file_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#5eead4] hover:underline max-w-[160px] truncate" title={v.file_name}>
                        <FileIcon className="w-3 h-3 shrink-0" /> <span className="truncate">{v.file_name || 'file'}</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#6b8788]">no file</span>
                    )}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={v.editor_status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={v.client_status} />
                      {(v.corrections || []).length > 0 && (
                        <button
                          onClick={() => setNotesFor(v)}
                          title="View correction notes"
                          className="p-1 rounded text-[#fb923c] hover:bg-[#2a1a0f]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {v.client_status === 'Correction' && v.editor_status !== 'Corrections Updated' && (
                        <button
                          onClick={() => markCorrectionsUpdated(v)}
                          title="Mark corrections updated & notify client"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2f3670] bg-[#12122a] text-[#a8a5ff] text-[10px] font-medium hover:bg-[#181840]"
                        >
                          <Sparkles className="w-3 h-3" /> Updated
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {postedEdit.id === v.id ? (
                      <div className="flex items-center gap-1.5">
                        <input type="date" value={postedEdit.value} onChange={(e) => setPostedEdit((s) => ({ ...s, value: e.target.value }))} className="focus-teal bg-[#070d0e] border border-[#243334] text-xs text-[#e6f7f6] rounded px-2 py-1" />
                        <button onClick={() => savePosted(v)} className="p-1 rounded text-[#4ade80] hover:bg-[#0e2a1e]"><Check className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setPostedEdit({ id: null, value: '' })} className="p-1 rounded text-[#f87171] hover:bg-[#2a1414]"><XIcon className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <button onClick={() => setPostedEdit({ id: v.id, value: v.posted_date || '' })} className="text-[#7c9394] hover:text-[#5eead4] text-xs inline-flex items-center gap-1">
                        <Pencil className="w-3 h-3" /> {v.posted_date || 'Set date'}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-[#e6f7f6] tabular-nums">₹{v.amount.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {v.file_url ? (
                        <a href={absoluteUrl(v.file_url)} target="_blank" rel="noreferrer" className="p-1.5 rounded-md text-[#5eead4] hover:bg-[#0f2020]"><Play className="w-4 h-4" /></a>
                      ) : (
                        <button onClick={() => toast('Upload a file first')} className="p-1.5 rounded-md text-[#4b6162] hover:bg-[#101a1b]"><Play className="w-4 h-4" /></button>
                      )}
                      <button onClick={() => setEditing(v)} className="p-1.5 rounded-md text-[#a8bcbd] hover:bg-[#101a1b]"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => remove(v)} className="p-1.5 rounded-md text-[#f87171] hover:bg-[#2a1414]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <VideoDialog open={addOpen} onOpenChange={setAddOpen} client={client} filter={filter} onSaved={refresh} />
      <VideoDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} client={client} filter={filter} onSaved={refresh} editing={editing} />
      <CorrectionNotesDialog
        open={!!notesFor}
        onOpenChange={(o) => !o && setNotesFor(null)}
        video={notesFor || {}}
        as="admin"
        canAdd={true}
        onSaved={refresh}
        composerLabel="Add editor note"
      />
    </>
  );
}

function VideoDialog({ open, onOpenChange, client, filter, onSaved, editing }) {
  const [addingCat, setAddingCat] = useState(false);
  const [newCat, setNewCat] = useState('');
  const buildDefault = React.useCallback(() => (editing || {
    name: '', category: CATS[0] || 'Long Video', duration: '00:30', version: 'V1',
    editor_status: 'Not Started', client_status: null, amount: 0,
    year: filter.year, month: filter.month || (new Date().getMonth() + 1),
    file_url: null, file_name: null,
  }), [editing, filter.month, filter.year]);
  const [form, setForm] = useState(buildDefault);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  // Reset the form every time the dialog opens (either fresh add or editing a
  // different item). Without this the previously-entered values leak across
  // openings — the bug reported by the user.
  React.useEffect(() => {
    if (open) {
      setForm(buildDefault());
      setAddingCat(false);
      setNewCat('');
      setProgress(0);
    }
  }, [open, buildDefault]);

  const onPickFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true); setProgress(0);
    try {
      const res = await uploadFile(f, setProgress);
      setForm((s) => ({ ...s, file_url: res.url, file_name: res.original_name }));
      toast.success('File uploaded');
    } catch (err) {
      toast.error('Upload failed');
    } finally {
      setUploading(false); setProgress(0);
    }
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error('Name required');
    try {
      if (editing) {
        await apiUpdateVideo(editing.id, {
          name: form.name.trim(),
          category: form.category,
          duration: form.duration,
          version: form.version,
          editor_status: form.editor_status,
          client_status: form.client_status,
          amount: Number(form.amount) || 0,
          year: form.year,
          month: form.month,
          file_url: form.file_url || null,
          file_name: form.file_name || null,
        });
        toast.success('Updated');
      } else {
        await apiCreateVideo({
          client_id: client.id,
          name: form.name.trim(),
          category: form.category,
          duration: form.duration,
          version: form.version,
          editor_status: form.editor_status,
          client_status: form.client_status,
          amount: Number(form.amount) || 0,
          year: form.year,
          month: form.month,
          file_url: form.file_url || null,
          file_name: form.file_name || null,
          due_date: `${MONTH_LABEL[(form.month || 1) - 1]} ${form.year}`,
          client_locked: false,
          posted_date: null,
        });
        toast.success('Added');
      }
      onSaved && onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Save failed');
    }
  };

  const addCategory = async () => {
    const c = newCat.trim();
    if (!c) return;
    try {
      await apiAddCategory(c);
      setForm((f) => ({ ...f, category: c }));
      setNewCat(''); setAddingCat(false);
      toast.success('Category saved');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Save failed');
    }
  };

  const removeCategory = async (name) => {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    try {
      await apiDeleteCategory(name);
      if (form.category === name) {
        setForm((f) => ({ ...f, category: CATS[0] || 'Long Video' }));
      }
      toast.success('Category removed');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Delete failed');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0a1112] border border-[#243334] text-[#e6f7f6] max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit Item' : 'Add Item'}</DialogTitle>
          <DialogDescription className="text-[#7c9394]">Video, poster, thumbnail, motion graphics — anything you edit.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <FieldWrap label="Name" full>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="e.g. Diwali Reel 01" data-testid="video-name-input" />
          </FieldWrap>
          <FieldWrap label="Category" full>
            {addingCat ? (
              <div className="flex gap-2">
                <input autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category" className="focus-teal flex-1 px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
                <button onClick={addCategory} className="px-3 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Add</button>
                <button onClick={() => { setAddingCat(false); setNewCat(''); }} className="px-3 rounded-lg border border-[#243334] text-sm text-[#a8bcbd] hover:bg-[#152223]">Cancel</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="focus-teal flex-1 px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" data-testid="video-category-select">
                  {CATS.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
                <button
                  onClick={() => form.category && removeCategory(form.category)}
                  disabled={!form.category || CATS.length <= 1}
                  title="Delete selected category"
                  data-testid="video-category-delete"
                  className="inline-flex items-center gap-1 px-3 rounded-lg border border-[#5b1e1e] bg-[#2a1414] text-[#f87171] hover:bg-[#3a1818] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setAddingCat(true)} data-testid="video-category-add" className="inline-flex items-center gap-1 px-3 rounded-lg border border-[#243334] text-sm text-[#5eead4] hover:bg-[#0f2020]"><Plus className="w-3.5 h-3.5" /> Custom</button>
              </div>
            )}
          </FieldWrap>
          <FieldWrap label="Duration"><input value={form.duration} onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="00:30" /></FieldWrap>
          <FieldWrap label="Version"><input value={form.version} onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="V1" /></FieldWrap>
          <FieldWrap label="Month">
            <select value={form.month} onChange={(e) => setForm((f) => ({ ...f, month: Number(e.target.value) }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
              {MONTH_LABEL.map((m, i) => (<option key={m} value={i + 1}>{m}</option>))}
            </select>
          </FieldWrap>
          <FieldWrap label="Year"><input type="number" value={form.year} onChange={(e) => setForm((f) => ({ ...f, year: Number(e.target.value) }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
          <FieldWrap label="Editor Status">
            <select value={form.editor_status} onChange={(e) => setForm((f) => ({ ...f, editor_status: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
              {['Not Started', 'In Progress', 'Sent To Client', 'Corrections Updated', 'Done'].map((s) => (<option key={s} value={s}>{s}</option>))}
            </select>
          </FieldWrap>
          <FieldWrap label="Amount (₹)"><input type="number" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
        </div>
        <div className="mt-1">
          <label className="block text-[12px] text-[#a8bcbd] mb-1">Preview File (video / image)</label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#5eead4] hover:bg-[#152223] cursor-pointer">
              <Upload className="w-4 h-4" /> {uploading ? `Uploading… ${progress}%` : 'Upload file'}
              <input type="file" className="hidden" onChange={onPickFile} disabled={uploading} />
            </label>
            {form.file_url && (
              <>
                <a href={absoluteUrl(form.file_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#a8bcbd] hover:text-[#e6f7f6] max-w-[220px] truncate">
                  <FileIcon className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{form.file_name}</span>
                </a>
                <button type="button" onClick={() => setForm((s) => ({ ...s, file_url: null, file_name: null }))} className="text-xs text-[#f87171] hover:underline">Remove</button>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#6b8788] mt-1">Clients will preview this in the portal and download it after they approve.</p>
        </div>
        <DialogFooter>
          <button onClick={() => onOpenChange(false)} className="px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]">Cancel</button>
          <button onClick={save} data-testid="video-save-btn" className="px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Save</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FieldWrap({ label, children, full }) {
  return (
    <div className={full ? 'col-span-2' : ''}>
      <label className="block text-[12px] text-[#a8bcbd] mb-1">{label}</label>
      {children}
    </div>
  );
}

/* -------------------------- EXPENSES TAB -------------------------- */
const EXPENSE_CATEGORIES = ['Travel', 'Courier', 'Voice Over', 'Stock Footage', 'Miscellaneous', 'Other'];

function ExpensesTab({ client, videos, expenses, bills, totals, refresh, filter }) {
  // Auto-generated billable items = Approved + Posted videos for the selected month.
  const items = useMemo(() => videos
    .filter((v) => ['Approved', 'Posted'].includes(v.client_status))
    .map((v) => ({
      id: v.id,
      file_name: v.file_name || `${v.name.replace(/\s+/g, '_')}_${(v.version || 'v1').toLowerCase()}`,
      category: v.category,
      duration: v.duration,
      version: v.version,
      amount: Number(v.amount || 0),
      status: v.client_status,
    })), [videos]);
  const editingEarned = items.reduce((a, it) => a + it.amount, 0);
  const manualTotal = expenses.reduce((a, e) => a + Number(e.amount || 0), 0);
  const totalSpend = editingEarned + manualTotal;

  const [year, month] = [filter.year, filter.month === 0 ? new Date().getMonth() + 1 : filter.month];

  // Add-expense dialog
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Miscellaneous',
    description: '',
    amount: 0,
    status: 'Unpaid',
  });

  const addExpense = async () => {
    if (!form.description.trim()) return toast.error('Description required');
    if (!form.amount || Number(form.amount) <= 0) return toast.error('Amount must be greater than 0');
    const d = new Date(form.date);
    try {
      await apiCreateExpense({
        client_id: client.id,
        date: form.date,
        description: form.description.trim(),
        amount: Number(form.amount) || 0,
        status: form.status,
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        category: form.category,
      });
      setForm({ date: new Date().toISOString().slice(0, 10), category: 'Miscellaneous', description: '', amount: 0, status: 'Unpaid' });
      setOpen(false); refresh && refresh();
      toast.success('Expense added');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Save failed');
    }
  };

  const toggleStatus = async (e) => {
    try {
      await apiUpdateExpense(e.id, { status: e.status === 'Paid' ? 'Unpaid' : 'Paid' });
      refresh && refresh();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Update failed');
    }
  };
  const removeExpense = async (e) => {
    try {
      await apiDeleteExpense(e.id);
      refresh && refresh();
      toast.success('Expense removed');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Delete failed');
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatMini label="Earned"      value={`₹${totalSpend.toLocaleString()}`}      tone="teal" />
        <StatMini label="Billed"      value={`₹${totals.billed.toLocaleString()}`} />
        <StatMini label="Paid"        value={`₹${totals.paid.toLocaleString()}`}     tone="green" />
        <StatMini label="Outstanding" value={`₹${totals.outstanding.toLocaleString()}`} tone="amber" />
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-end">
        <div className="text-[12px] text-[#6b8788] mr-auto">Auto-generated video items + manual expenses for {MONTH_LABEL[month] || ''} {year}. Use the Billing tab to generate a bill.</div>
        <button data-testid="expense-add-btn" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">
          <Plus className="w-4 h-4" /> Add Expense
        </button>
      </div>

      {/* Auto video items */}
      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#152223] flex items-center gap-2 text-sm">
          <Video className="w-4 h-4 text-[#5eead4]" />
          <span className="font-semibold text-[#e6f7f6]">Editing Charges</span>
          <span className="text-[11px] text-[#6b8788] ml-auto">Approved &amp; Posted videos · auto</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0d1516] text-[11px] uppercase tracking-wider text-[#6b8788]">
              <tr>
                <th className="text-left px-4 py-3 font-medium w-14">S. No</th>
                <th className="text-left px-4 py-3 font-medium">File Name</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-left px-4 py-3 font-medium w-24">Duration</th>
                <th className="text-left px-4 py-3 font-medium w-20">Version</th>
                <th className="text-right px-4 py-3 font-medium w-32">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152223]">
              {items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-[#6b8788]">No approved video items yet this month.</td></tr>
              ) : items.map((it, idx) => (
                <tr key={it.id} className="ev-row">
                  <td className="px-4 py-3 text-[#7c9394] tabular-nums">{idx + 1}</td>
                  <td className="px-4 py-3 text-[#e6f7f6] break-all">{it.file_name}</td>
                  <td className="px-4 py-3 text-[#a8bcbd]">{it.category}</td>
                  <td className="px-4 py-3 text-[#a8bcbd] tabular-nums">{it.duration}</td>
                  <td className="px-4 py-3 text-[#a8bcbd] font-mono">{it.version}</td>
                  <td className="px-4 py-3 text-right text-[#e6f7f6] tabular-nums">₹{it.amount.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual expenses */}
      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#152223] flex items-center gap-2 text-sm">
          <Wallet className="w-4 h-4 text-[#fbbf24]" />
          <span className="font-semibold text-[#e6f7f6]">Additional Expenses</span>
          <span className="text-[11px] text-[#6b8788] ml-auto">Manual · included in bill</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0d1516] text-[11px] uppercase tracking-wider text-[#6b8788]">
              <tr>
                <th className="text-left px-4 py-3 font-medium w-28">Date</th>
                <th className="text-left px-4 py-3 font-medium w-36">Category</th>
                <th className="text-left px-4 py-3 font-medium">Description</th>
                <th className="text-right px-4 py-3 font-medium w-32">Amount</th>
                <th className="text-left px-4 py-3 font-medium w-24">Status</th>
                <th className="px-4 py-3 font-medium w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152223]">
              {expenses.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-[#6b8788]">No additional expenses.</td></tr>
              ) : expenses.map((e) => (
                <tr key={e.id} className="ev-row">
                  <td className="px-4 py-3 text-[#a8bcbd] tabular-nums">{e.date}</td>
                  <td className="px-4 py-3 text-[#a8bcbd]">{e.category || 'Miscellaneous'}</td>
                  <td className="px-4 py-3 text-[#e6f7f6]">{e.description}</td>
                  <td className="px-4 py-3 text-right text-[#e6f7f6] tabular-nums">₹{Number(e.amount).toLocaleString()}</td>
                  <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => toggleStatus(e)} title="Toggle Paid/Unpaid" className="p-1.5 rounded-md text-[#5eead4] hover:bg-[#0f2020]"><Check className="w-4 h-4" /></button>
                      <button onClick={() => removeExpense(e)} title="Delete" className="p-1.5 rounded-md text-[#f87171] hover:bg-[#2a1414]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {(items.length > 0 || expenses.length > 0) && (
                <tr className="bg-[#0d1516]">
                  <td className="px-4 py-3 font-semibold text-[#5eead4]" colSpan={3}>Total Spend (Editing + Additional)</td>
                  <td className="px-4 py-3 text-right font-semibold text-[#5eead4] tabular-nums" colSpan={3}>₹{totalSpend.toLocaleString()}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[#0a1112] border border-[#243334] text-[#e6f7f6]">
          <DialogHeader><DialogTitle>New Expense</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <FieldWrap label="Date"><input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
            <FieldWrap label="Category">
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FieldWrap>
            <FieldWrap label="Description" full><input data-testid="expense-desc-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="e.g. Cab to shoot location" /></FieldWrap>
            <FieldWrap label="Amount (₹)"><input type="number" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
            <FieldWrap label="Status">
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
                <option value="Unpaid">Unpaid</option>
                <option value="Paid">Paid</option>
              </select>
            </FieldWrap>
          </div>
          <DialogFooter>
            <button onClick={() => setOpen(false)} className="px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]">Cancel</button>
            <button data-testid="expense-save-btn" onClick={addExpense} className="px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* -------------------------- BILLING TAB -------------------------- */
function BillingTab({ client, videos, expenses, bills, refresh, filter }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const autoSum = useMemo(() => {
    // Approved (or Posted) videos are billable + manual expenses for the month.
    const videoTotal = videos
      .filter((v) => ['Approved', 'Posted'].includes(v.client_status))
      .reduce((a, v) => a + Number(v.amount || 0), 0);
    const expenseTotal = (expenses || []).reduce((a, e) => a + Number(e.amount || 0), 0);
    return videoTotal + expenseTotal;
  }, [videos, expenses]);

  const [form, setForm] = useState({ subtotal: autoSum, discount: 0, tax: 0 });
  React.useEffect(() => { setForm((f) => ({ ...f, subtotal: autoSum })); }, [autoSum]);
  const grand = Math.max(0, Number(form.subtotal || 0) - Number(form.discount || 0) + Number(form.tax || 0));

  const [year, month] = [filter.year, filter.month === 0 ? new Date().getMonth() + 1 : filter.month];
  const existing = bills.find((b) => b.year === year && b.month === month);

  const generate = async () => {
    try {
      if (existing) {
        await apiUpdateBill(existing.id, {
          subtotal: Number(form.subtotal) || 0,
          discount: Number(form.discount) || 0,
          tax: Number(form.tax) || 0,
          total_amount: grand,
        });
        toast.success('Bill updated');
      } else {
        await apiUpsertBill({
          client_id: client.id,
          year, month,
          subtotal: Number(form.subtotal) || 0,
          discount: Number(form.discount) || 0,
          tax: Number(form.tax) || 0,
          total_amount: grand,
          status: 'Generated',
        });
        toast.success('Bill generated');
      }
      setOpen(false); refresh && refresh();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Save failed');
    }
  };

  const markPaid = async (b) => {
    const next = b.status === 'Paid' ? 'Generated' : 'Paid';
    try {
      await apiUpdateBill(b.id, { status: next });
      refresh && refresh();
      toast.success(`Marked ${next}`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Update failed');
    }
  };

  const sendToClient = async (b) => {
    try {
      await apiSendBill(b.id);
      refresh && refresh();
      toast.success(b.sent_at ? 'Invoice resent to client' : 'Invoice sent to client');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Send failed');
    }
  };

  const deleteBill = async (b) => {
    if (!window.confirm(`Delete invoice ${b.invoice_no || b.id}? This cannot be undone.`)) return;
    try {
      await apiDeleteBill(b.id);
      refresh && refresh();
      toast.success('Bill deleted');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Delete failed');
    }
  };
  const openInvoice = (b) => navigate(`/invoice/${b.id}`);

  return (
    <>
      <div className="flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">
          <FilePlus2 className="w-4 h-4" /> Generate Bill for {MONTH_LABEL[month-1]} {year}
        </button>
      </div>

      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#152223]">
          <h3 className="text-base font-semibold text-[#e6f7f6] flex items-center gap-2"><ReceiptText className="w-4 h-4 text-[#2dd4bf]" /> Bills</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0d1516] text-[11px] uppercase tracking-wider text-[#6b8788]">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Invoice #</th>
                <th className="text-left px-4 py-3 font-medium">Period</th>
                <th className="text-left px-4 py-3 font-medium">Generated</th>
                <th className="text-right px-4 py-3 font-medium">Total</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152223]">
              {bills.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[#6b8788]">No bills for this period.</td></tr>
              ) : bills.map((b) => (
                <tr key={b.id} className="ev-row">
                  <td className="px-4 py-3 text-[#e6f7f6] font-mono">{b.invoice_no || b.id}</td>
                  <td className="px-4 py-3 text-[#e6f7f6]">{MONTH_LABEL[b.month-1]} {b.year}</td>
                  <td className="px-4 py-3 text-[#a8bcbd]">{b.generated_at}</td>
                  <td className="px-4 py-3 text-right text-[#e6f7f6] tabular-nums">₹{Number(b.total_amount).toLocaleString()}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2 flex-wrap">
                      <button onClick={() => openInvoice(b)} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[#243334] bg-[#0f1819] text-[#5eead4] hover:bg-[#152223]" data-testid={`invoice-open-${b.id}`}><ExternalLink className="w-3 h-3" /> Invoice</button>
                      {b.status !== 'Paid' && (
                        <button
                          onClick={() => sendToClient(b)}
                          className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[#1d5b62] bg-[#0f2429] text-[#5eead4] hover:bg-[#132e34]"
                          data-testid={`bill-send-${b.id}`}
                        >
                          <Upload className="w-3 h-3" /> {b.sent_at ? 'Resend' : 'Send to Client'}
                        </button>
                      )}
                      <button onClick={() => markPaid(b)} className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded border ${b.status === 'Paid' ? 'border-[#5c4711] bg-[#241d0f] text-[#fbbf24]' : 'border-[#1e5a3d] bg-[#0e2a1e] text-[#4ade80]'} hover:opacity-90`} data-testid={`bill-mark-paid-${b.id}`}>
                        <Check className="w-3 h-3" /> {b.status === 'Paid' ? 'Mark Unpaid' : 'Mark Paid'}
                      </button>
                      <button
                        onClick={() => deleteBill(b)}
                        className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[#5b1e1e] bg-[#2a1414] text-[#f87171] hover:bg-[#3a1818]"
                        data-testid={`bill-delete-${b.id}`}
                        title="Delete bill"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[#0a1112] border border-[#243334] text-[#e6f7f6]">
          <DialogHeader>
            <DialogTitle>Generate Bill — {MONTH_LABEL[month-1]} {year}</DialogTitle>
            <DialogDescription className="text-[#7c9394]">Pre-filled from Approved videos + expenses. Edit if needed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="px-3 py-2 rounded-lg bg-[#0f1819] border border-[#243334] text-sm text-[#a8bcbd] flex justify-between">
              <span>Auto-sum (Approved videos + expenses)</span>
              <span className="text-[#5eead4] tabular-nums">₹{autoSum.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <FieldWrap label="Subtotal (₹)">
                <input type="number" value={form.subtotal} onChange={(e) => setForm((s) => ({ ...s, subtotal: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
              </FieldWrap>
              <FieldWrap label="Discount (₹)">
                <input type="number" value={form.discount} onChange={(e) => setForm((s) => ({ ...s, discount: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
              </FieldWrap>
              <FieldWrap label="Tax (₹)">
                <input type="number" value={form.tax} onChange={(e) => setForm((s) => ({ ...s, tax: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
              </FieldWrap>
            </div>
            <div className="mt-1 px-3 py-2 rounded-lg bg-[#0e2a1e] border border-[#1e5a3d] text-sm text-[#4ade80] flex justify-between">
              <span className="font-semibold">Grand Total</span>
              <span className="tabular-nums font-bold">₹{grand.toLocaleString()}</span>
            </div>
            {existing && <div className="text-xs text-[#fbbf24]">A bill already exists for this period. Saving will update it.</div>}
          </div>
          <DialogFooter>
            <button onClick={() => setOpen(false)} className="px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]">Cancel</button>
            <button onClick={generate} className="px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Save Bill</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* -------------------------- ACCESS TAB -------------------------- */
function AccessTab({ client, refresh }) {
  const [form, setForm] = useState({
    username: client.username || '',
    password: '',
    country_code: client.country_code || '+91',
    whatsapp_number: client.whatsapp_number || '',
    whatsapp_enabled: client.whatsapp_enabled !== false,
  });
  const [showPw, setShowPw] = useState(false);

  const save = async () => {
    if (!form.username.trim()) return toast.error('Username is required');
    const dup = clients.find((c) => c.id !== client.id && c.username.toLowerCase() === form.username.trim().toLowerCase());
    if (dup) return toast.error('Username already used');
    // Build E.164 phone: country_code + digits (strip non-digits from the number)
    const digits = (form.whatsapp_number || '').replace(/\D+/g, '');
    const cc = (form.country_code || '').trim();
    let e164 = '';
    if (digits) {
      if (!cc.startsWith('+')) return toast.error('Country code must start with + (e.g. +91)');
      e164 = `${cc}${digits}`;
    }

    const patch = {
      username: form.username.trim().toLowerCase(),
      country_code: cc,
      whatsapp_number: e164,
      whatsapp_enabled: !!form.whatsapp_enabled,
    };
    if (form.password && form.password.trim()) patch.password = form.password;
    try {
      await apiUpdateClient(client.id, patch);
      setForm((f) => ({ ...f, password: '' }));
      refresh && refresh();
      toast.success('Access settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Update failed');
    }
  };

  const copy = () => {
    const pw = form.password || '(current password — hidden)';
    navigator.clipboard?.writeText(`Username: ${client.username}\nPassword: ${pw}`);
    toast.success('Credentials copied');
  };

  return (
    <div className="bg-[#0a1112] border border-[#152223] rounded-xl p-6 max-w-2xl space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-4 h-4 text-[#5eead4]" />
          <h3 className="text-base font-semibold text-[#e6f7f6]">Portal Credentials</h3>
        </div>
        <p className="text-sm text-[#7c9394] mb-4">
          The client uses these to sign into their portal. Passwords are hashed and cannot be shown once saved — enter a new one to reset.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <FieldWrap label="Username" full>
            <input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value.replace(/\s+/g, '').toLowerCase() }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
          </FieldWrap>
          <FieldWrap label="Password (leave blank to keep)" full>
            <div className="relative">
              <input
                data-testid="access-password-input"
                value={form.password}
                type={showPw ? 'text' : 'password'}
                placeholder="Enter new password to reset"
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="focus-teal w-full px-3 py-2 pr-10 rounded-lg bg-[#070d0e] border border-[#243334] text-sm"
              />
              <button
                type="button"
                data-testid="access-password-eye"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShowPw((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-[#a8bcbd] hover:text-[#5eead4]"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </FieldWrap>
        </div>
      </div>

      <div className="pt-4 border-t border-[#152223]">
        <div className="flex items-center gap-2 mb-4">
          <Phone className="w-4 h-4 text-[#5eead4]" />
          <h3 className="text-base font-semibold text-[#e6f7f6]">WhatsApp Notifications</h3>
        </div>
        <p className="text-sm text-[#7c9394] mb-4">
          Used to send video ready alerts and invoice notifications. Numbers are stored in E.164 format (e.g. <span className="text-[#a8bcbd] font-mono">+919876543210</span>).
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[12px] text-[#a8bcbd] mb-1">Country Code</label>
            <input
              value={form.country_code}
              onChange={(e) => setForm((f) => ({ ...f, country_code: e.target.value.replace(/[^+\d]/g, '') }))}
              placeholder="+91"
              className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm font-mono"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-[12px] text-[#a8bcbd] mb-1">WhatsApp Number</label>
            <input
              data-testid="access-whatsapp-input"
              value={form.whatsapp_number.replace(/^\+\d+/, '')}
              onChange={(e) => setForm((f) => ({ ...f, whatsapp_number: e.target.value.replace(/\D+/g, '') }))}
              placeholder="9876543210"
              className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm font-mono"
            />
          </div>
        </div>
        <label className="mt-4 inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.whatsapp_enabled}
            onChange={(e) => setForm((f) => ({ ...f, whatsapp_enabled: e.target.checked }))}
            className="w-4 h-4 rounded border-[#243334] bg-[#070d0e] accent-[#2dd4bf]"
          />
          <span className="text-sm text-[#a8bcbd]">Send WhatsApp notifications to this client</span>
        </label>
      </div>

      <div className="flex items-center gap-2 pt-2">
        <button onClick={save} data-testid="access-save-btn" className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold"><Save className="w-4 h-4" /> Save</button>
        <button onClick={copy} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]"><Copy className="w-4 h-4" /> Copy</button>
      </div>
    </div>
  );
}
