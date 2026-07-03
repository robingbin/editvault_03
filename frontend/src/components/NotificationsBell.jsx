import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { activityLog } from '../lib/store';

const LS_KEY = 'ev.notif.state.v1';

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { readIds: [], hiddenIds: [] };
    const parsed = JSON.parse(raw);
    return { readIds: parsed.readIds || [], hiddenIds: parsed.hiddenIds || [] };
  } catch (_) {
    return { readIds: [], hiddenIds: [] };
  }
}
function saveState(state) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (_) { /* noop */ }
}

export default function NotificationsBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(loadState);

  const visible = useMemo(
    () => activityLog.filter((a) => !state.hiddenIds.includes(a.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.hiddenIds, activityLog.length]
  );
  const readSet = useMemo(() => new Set(state.readIds), [state.readIds]);
  const unread = visible.filter((a) => !readSet.has(a.id)).length;

  useEffect(() => { saveState(state); }, [state]);

  const markRead = (id) => setState((s) =>
    readSet.has(id) ? s : { ...s, readIds: Array.from(new Set([...s.readIds, id])) }
  );

  const toggleOpen = () => {
    setOpen((prev) => !prev);
  };

  const markAllRead = () => {
    const ids = visible.map((a) => a.id);
    setState((s) => ({ ...s, readIds: Array.from(new Set([...s.readIds, ...ids])) }));
  };

  const clearAll = () => {
    const ids = visible.map((a) => a.id);
    setState((s) => ({ ...s, hiddenIds: Array.from(new Set([...s.hiddenIds, ...ids])) }));
  };

  const openTarget = (a) => {
    markRead(a.id);
    setOpen(false);
    if (a.target_type === 'invoice' && a.target_id) {
      navigate(`/invoice/${a.target_id}`);
    } else if (a.target_type === 'video' && a.target_id) {
      // Portal has no per-video route yet — take user to their dashboard where the item lives.
      navigate('/portal');
    }
  };

  return (
    <div className="relative">
      <button
        data-testid="notifications-bell"
        onClick={toggleOpen}
        aria-label="Notifications"
        className="relative p-2 rounded-md text-[#a8bcbd] hover:text-[#e6f7f6] hover:bg-[#101a1b] transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#2dd4bf] text-[10px] font-bold text-[#062626] flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-[22rem] max-w-[92vw] z-40 bg-[#0f1819] border border-[#243334] rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#243334] flex items-center gap-2">
              <div className="text-sm font-semibold text-[#e6f7f6] flex-1">Notifications</div>
              <button
                onClick={markAllRead}
                data-testid="notif-mark-all-read"
                disabled={unread === 0}
                title="Mark all as read"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[#a8bcbd] hover:text-[#5eead4] hover:bg-[#101a1b] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all
              </button>
              <button
                onClick={clearAll}
                data-testid="notif-clear-all"
                disabled={visible.length === 0}
                title="Clear from panel"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[#a8bcbd] hover:text-[#f87171] hover:bg-[#101a1b] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {visible.length === 0 ? (
                <div className="px-4 py-10 text-center text-[#6b8788] text-sm">No notifications.</div>
              ) : visible.map((a) => {
                const isRead = readSet.has(a.id);
                const canOpen = a.target_type && a.target_id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => (canOpen ? openTarget(a) : markRead(a.id))}
                    className={`w-full text-left px-4 py-3 border-b border-[#152223] last:border-b-0 hover:bg-[#101a1b] flex gap-3 items-start ${canOpen ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <span className={`mt-1.5 inline-block w-2 h-2 rounded-full shrink-0 ${isRead ? 'bg-transparent' : 'bg-[#2dd4bf]'}`} />
                    <div className="min-w-0 flex-1">
                      <div className={`text-[13px] ${isRead ? 'text-[#a8bcbd]' : 'text-[#e6f7f6]'}`}>
                        <span className="text-[#5eead4]">{a.actor}</span> {a.action} <span className="text-[#a8bcbd]">&ldquo;{a.target}&rdquo;</span>
                      </div>
                      <div className="text-[11px] text-[#6b8788] mt-0.5">{a.client || '—'} · {new Date(a.at).toLocaleString()}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
