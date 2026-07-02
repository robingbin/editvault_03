import React, { useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, IndianRupee, Plus, Play, Pencil, Trash2, Video, KeyRound, Wallet, ReceiptText, FilePlus2, Check, X as XIcon, Save, Eye, EyeOff, Copy, Download, Upload, FileText as FileIcon, ExternalLink, Sparkles } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import MonthYearFilter from '../components/MonthYearFilter';
import CorrectionNotesDialog from '../components/CorrectionNotesDialog';
import { clients, getClientById, getVideosByClient, getExpensesByClient, getBillsByClient, videos as ALL_VIDEOS, expenses as ALL_EXP, bills as ALL_BILLS, categories as CATS, MONTH_LABEL, persist, uid, nextInvoiceNo, apiUpdateClient, apiUpsertBill, apiUpdateBill, apiDeleteBill } from '../lib/store';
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

  const inMonth = React.useCallback((y, m) => (filter.month === 0 ? y === filter.year : y === filter.year && m === filter.month), [filter]);
  const vList  = useMemo(() => client ? getVideosByClient(client.id).filter((v) => inMonth(v.year, v.month)) : [],   [client, filter, tick, inMonth]);
  const eList  = useMemo(() => client ? getExpensesByClient(client.id).filter((e) => inMonth(e.year, e.month)) : [], [client, filter, tick, inMonth]);
  const bList  = useMemo(() => client ? getBillsByClient(client.id).filter((b) => inMonth(b.year, b.month)) : [],    [client, filter, tick, inMonth]);

  const totals = useMemo(() => {
    const amt = vList.reduce((a, v) => a + Number(v.amount || 0), 0);
    const billable = vList.filter((v) => v.client_status === 'Approved' && v.client_locked).reduce((a, v) => a + Number(v.amount || 0), 0);
    const paid = eList.filter((e) => e.status === 'Paid').reduce((a, e) => a + Number(e.amount || 0), 0);
    const outstanding = eList.filter((e) => e.status !== 'Paid').reduce((a, e) => a + Number(e.amount || 0), 0);
    return { count: vList.length, amount: amt, billable, paid, outstanding };
  }, [vList, eList]);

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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0f3a37] to-[#0d2a28] border border-[#1e3a3b] flex items-center justify-center text-2xl text-[#5eead4] font-semibold">{client.name.slice(0,1)}</div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-[#e6f7f6]">{client.name}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#a8bcbd]">
              <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#6b8788]" />{client.phone || '—'}</span>
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#6b8788]" />{client.email || '—'}</span>
              <span className="inline-flex items-center gap-1.5"><IndianRupee className="w-3.5 h-3.5 text-[#6b8788]" />{client.monthlyFee.toLocaleString()} / month</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <StatMini label="Videos"      value={totals.count} />
            <StatMini label="Billed"      value={`₹${totals.paid.toLocaleString()}`} tone="green" />
            <StatMini label="Outstanding" value={`₹${totals.outstanding.toLocaleString()}`} tone="amber" />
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
      {tab === 'expenses' && <ExpensesTab client={client} expenses={eList} refresh={refresh} filter={filter} />}
      {tab === 'billing'  && <BillingTab  client={client} videos={vList} expenses={eList} bills={bList} refresh={refresh} filter={filter} />}
      {tab === 'access'   && <AccessTab   client={client} refresh={refresh} />}
    </div>
  );
}

function StatMini({ label, value, tone = 'default' }) {
  const color = tone === 'green' ? 'text-[#4ade80]' : tone === 'amber' ? 'text-[#fbbf24]' : 'text-[#e6f7f6]';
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
        <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">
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
  const [form, setForm] = useState(() => editing || {
    name: '', category: CATS[0], duration: '00:30', version: 'V1',
    editor_status: 'Not Started', client_status: null, amount: 0,
    year: filter.year, month: filter.month || (new Date().getMonth() + 1),
    file_url: null, file_name: null,
  });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  React.useEffect(() => { if (editing) setForm(editing); }, [editing]);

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

  const save = () => {
    if (!form.name.trim()) return toast.error('Name required');
    if (editing) {
      Object.assign(editing, form);
    } else {
      ALL_VIDEOS.push({ id: uid('v'), client_id: client.id, client_locked: false, posted_date: null, due_date: `${MONTH_LABEL[(form.month || 1) - 1]} ${form.year}`, ...form, amount: Number(form.amount) || 0 });
    }
    onSaved();
    onOpenChange(false);
    toast.success(editing ? 'Updated' : 'Added');
  };

  const addCategory = () => {
    const c = newCat.trim();
    if (!c) return;
    if (!CATS.includes(c)) CATS.push(c);
    setForm((f) => ({ ...f, category: c }));
    setNewCat(''); setAddingCat(false);
    persist();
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
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="e.g. Diwali Reel 01" />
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
                <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="focus-teal flex-1 px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
                  {CATS.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
                <button onClick={() => setAddingCat(true)} className="inline-flex items-center gap-1 px-3 rounded-lg border border-[#243334] text-sm text-[#5eead4] hover:bg-[#0f2020]"><Plus className="w-3.5 h-3.5" /> Custom</button>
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
          <button onClick={save} className="px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Save</button>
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
function ExpensesTab({ client, expenses, refresh, filter }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0,10), description: '', amount: 0, status: 'Unpaid' });

  const save = () => {
    if (!form.description.trim()) return toast.error('Description required');
    const d = new Date(form.date);
    ALL_EXP.push({ id: uid('e'), client_id: client.id, date: form.date, description: form.description.trim(), amount: Number(form.amount) || 0, status: form.status, year: d.getFullYear(), month: d.getMonth() + 1 });
    setForm({ date: new Date().toISOString().slice(0,10), description: '', amount: 0, status: 'Unpaid' });
    setOpen(false); refresh();
    toast.success('Expense added');
  };

  const toggleStatus = (e) => { e.status = e.status === 'Paid' ? 'Unpaid' : 'Paid'; refresh(); };
  const remove = (e) => { const i = ALL_EXP.findIndex((x) => x.id === e.id); if (i >= 0) { ALL_EXP.splice(i, 1); refresh(); } };

  const totals = expenses.reduce((a, e) => { a.total += Number(e.amount || 0); if (e.status === 'Paid') a.paid += Number(e.amount || 0); else a.due += Number(e.amount || 0); return a; }, { total: 0, paid: 0, due: 0 });

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatMini label="Total Billed" value={`₹${totals.total.toLocaleString()}`} />
        <StatMini label="Total Paid"   value={`₹${totals.paid.toLocaleString()}`} tone="green" />
        <StatMini label="Outstanding"  value={`₹${totals.due.toLocaleString()}`} tone="amber" />
      </div>

      <div className="flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">
          <Plus className="w-4 h-4" /> Add Expense
        </button>
      </div>

      <div className="bg-[#0a1112] border border-[#152223] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0d1516] text-[11px] uppercase tracking-wider text-[#6b8788]">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Description</th>
                <th className="text-right px-4 py-3 font-medium">Amount</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152223]">
              {expenses.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[#6b8788]">No expenses in this period.</td></tr>
              ) : expenses.map((e) => (
                <tr key={e.id} className="ev-row">
                  <td className="px-4 py-3 text-[#a8bcbd] tabular-nums">{e.date}</td>
                  <td className="px-4 py-3 text-[#e6f7f6]">{e.description}</td>
                  <td className="px-4 py-3 text-right text-[#e6f7f6] tabular-nums">₹{Number(e.amount).toLocaleString()}</td>
                  <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => toggleStatus(e)} title="Toggle Paid/Unpaid" className="p-1.5 rounded-md text-[#5eead4] hover:bg-[#0f2020]"><Check className="w-4 h-4" /></button>
                      <button onClick={() => remove(e)} className="p-1.5 rounded-md text-[#f87171] hover:bg-[#2a1414]"><Trash2 className="w-4 h-4" /></button>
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
          <DialogHeader><DialogTitle>New Expense</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <FieldWrap label="Date"><input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
            <FieldWrap label="Amount (₹)"><input type="number" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" /></FieldWrap>
            <FieldWrap label="Description" full><input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" placeholder="e.g. Thumbnail design" /></FieldWrap>
            <FieldWrap label="Status">
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm">
                <option value="Unpaid">Unpaid</option>
                <option value="Paid">Paid</option>
              </select>
            </FieldWrap>
          </div>
          <DialogFooter>
            <button onClick={() => setOpen(false)} className="px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]">Cancel</button>
            <button onClick={save} className="px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold">Save</button>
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
    // Approved (or Posted, which is a later stage of Approved) videos are billable.
    return videos
      .filter((v) => ['Approved', 'Posted'].includes(v.client_status))
      .reduce((a, v) => a + Number(v.amount || 0), 0);
  }, [videos]);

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
          status: 'Pending',
        });
        toast.success('Bill generated');
      }
      setOpen(false); refresh && refresh();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Save failed');
    }
  };

  const markPaid = async (b) => {
    const next = b.status === 'Paid' ? 'Pending' : 'Paid';
    try {
      await apiUpdateBill(b.id, { status: next });
      refresh && refresh();
      toast.success(`Marked ${next}`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Update failed');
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
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openInvoice(b)} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[#243334] bg-[#0f1819] text-[#5eead4] hover:bg-[#152223]"><ExternalLink className="w-3 h-3" /> Invoice</button>
                      <button onClick={() => markPaid(b)} className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded border ${b.status === 'Paid' ? 'border-[#5c4711] bg-[#241d0f] text-[#fbbf24]' : 'border-[#1e5a3d] bg-[#0e2a1e] text-[#4ade80]'} hover:opacity-90`}>
                        <Check className="w-3 h-3" /> {b.status === 'Paid' ? 'Mark Pending' : 'Mark Paid'}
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
  const [form, setForm] = useState({ username: client.username || '', password: '' });
  const [showPw, setShowPw] = useState(false);

  const save = async () => {
    if (!form.username.trim()) return toast.error('Username is required');
    const dup = clients.find((c) => c.id !== client.id && c.username.toLowerCase() === form.username.trim().toLowerCase());
    if (dup) return toast.error('Username already used');
    const patch = { username: form.username.trim().toLowerCase() };
    if (form.password && form.password.trim()) patch.password = form.password;
    try {
      await apiUpdateClient(client.id, patch);
      setForm((f) => ({ ...f, password: '' }));
      refresh && refresh();
      toast.success('Credentials updated');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Update failed');
    }
  };

  const copy = () => {
    const pw = form.password || '••••••••';
    navigator.clipboard?.writeText(`Username: ${client.username}\nPassword: ${pw}`);
    toast.success('Credentials copied');
  };

  return (
    <div className="bg-[#0a1112] border border-[#152223] rounded-xl p-6 max-w-xl">
      <div className="flex items-center gap-2 mb-4">
        <KeyRound className="w-4 h-4 text-[#5eead4]" />
        <h3 className="text-base font-semibold text-[#e6f7f6]">Portal Credentials</h3>
      </div>
      <p className="text-sm text-[#7c9394] mb-4">The client uses these to sign into their portal. You can change them anytime.</p>
      <div className="grid grid-cols-2 gap-3">
        <FieldWrap label="Username" full>
          <input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value.replace(/\s+/g, '').toLowerCase() }))} className="focus-teal w-full px-3 py-2 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
        </FieldWrap>
        <FieldWrap label="Password (leave blank to keep)" full>
          <div className="relative">
            <input value={form.password} type={showPw ? 'text' : 'password'} placeholder="••••••••" onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="focus-teal w-full px-3 py-2 pr-9 rounded-lg bg-[#070d0e] border border-[#243334] text-sm" />
            <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6b8788] hover:text-[#e6f7f6]">
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </FieldWrap>
      </div>
      <div className="mt-5 flex items-center gap-2">
        <button onClick={save} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2dd4bf] hover:bg-[#26c1ad] text-[#062626] text-sm font-semibold"><Save className="w-4 h-4" /> Save</button>
        <button onClick={copy} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#243334] bg-[#0f1819] text-sm text-[#a8bcbd] hover:bg-[#152223]"><Copy className="w-4 h-4" /> Copy</button>
      </div>
    </div>
  );
}
