'use client';

import AppSelect from '@/components/ui/app-select';

import { useEffect, useState } from 'react';
import { useUser } from '@/lib/supabase/use-user';
import { CheckCircle2, Loader2, ShieldQuestion } from 'lucide-react';

const QUESTIONS = [
  { id: 'first_school', label: 'What was the name of your first school?' },
  { id: 'childhood_city', label: 'In which town or city did you spend most of your childhood?' },
  { id: 'first_pet', label: 'What was the name of your first pet?' },
  { id: 'memorable_teacher', label: 'What was the surname of a teacher you remember?' },
  { id: 'first_job', label: 'What was your first job?' },
  { id: 'childhood_friend', label: 'What was the first name of a childhood friend?' },
  { id: 'favourite_book', label: 'What was the title of a book you remember from school?' },
  { id: 'family_nickname', label: 'What nickname did your family use for you?' },
];

const panel = 'rounded-xl border border-[#E7E3E0] bg-white';
type Entry = { questionId: string; answer: string };

export default function SecurityQuestionsPanel() {
  const { user } = useUser();
  const [configured, setConfigured] = useState(false);
  const [savedQuestions, setSavedQuestions] = useState<string[]>([]);
  const [entries, setEntries] = useState<Entry[]>([
    { questionId: '', answer: '' }, { questionId: '', answer: '' }, { questionId: '', answer: '' },
  ]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const call = async (method: 'GET' | 'POST' | 'DELETE', body?: unknown) => {
    if (!user) throw new Error('Sign in again to manage your security questions.');
    const token = await user.getIdToken();
    const response = await fetch('/api/account/security/questions', {
      method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Security questions could not be updated.');
    return data;
  };

  const refresh = async () => {
    const data = await call('GET');
    setConfigured(!!data.configured);
    setSavedQuestions(Array.isArray(data.questions) ? data.questions : []);
  };

  useEffect(() => {
    let active = true;
    call('GET').then(data => {
      if (!active) return;
      setConfigured(!!data.configured);
      setSavedQuestions(Array.isArray(data.questions) ? data.questions : []);
    }).catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  const update = (index: number, key: keyof Entry, value: string) => {
    setEntries(current => current.map((entry, i) => i === index ? { ...entry, [key]: value } : entry));
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await call('POST', { entries });
      await refresh(); setEditing(false);
      setEntries([{ questionId: '', answer: '' }, { questionId: '', answer: '' }, { questionId: '', answer: '' }]);
      setNotice('Your security questions have been saved securely.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your questions.'); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!window.confirm('Remove your saved security questions?')) return;
    setBusy(true); setError(''); setNotice('');
    try { await call('DELETE'); setConfigured(false); setSavedQuestions([]); setNotice('Security questions removed.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not remove your questions.'); }
    finally { setBusy(false); }
  };

  return <section className={panel + ' overflow-hidden'}>
    <div className="flex items-center gap-3 border-b border-[#E7E3E0] bg-[#F8F4EF] p-5">
      <ShieldQuestion className="h-5 w-5 text-[#191719]" />
      <div><h3 className="text-sm font-semibold text-[#191719]">Security questions</h3><p className="mt-1 text-xs text-[#777477]">Add an extra identity check for future account-recovery workflows.</p></div>
    </div>
    <div className="space-y-4 p-5">
      {loading ? <div className="flex items-center gap-2 py-5 text-sm text-[#777477]"><Loader2 className="h-4 w-4 animate-spin"/>Checking your settings…</div> : <>
        {configured && !editing ? <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F36B0B]"><CheckCircle2 className="h-4 w-4"/>Three questions are configured</div>
          <ol className="list-decimal space-y-2 pl-5 text-xs text-[#777477]">{savedQuestions.map((id) => <li key={id}>{QUESTIONS.find(q => q.id === id)?.label || 'Saved question'} </li>)}</ol>
          <p className="text-xs leading-5 text-[#777477]">Answers are never displayed again. Changing your questions replaces the existing set.</p>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-semibold text-white">Change questions</button><button type="button" onClick={remove} disabled={busy} className="rounded-lg border border-[#E7E3E0] px-4 py-2.5 text-xs font-semibold text-[#C43D3D] disabled:opacity-50">Remove questions</button></div>
        </div> : <form onSubmit={save} className="space-y-4">
          <p className="text-xs leading-5 text-[#777477]">Choose three different questions and provide answers only you are likely to remember. Use answers that are not easy to find on social media. Answers are normalized and stored as salted one-way hashes.</p>
          {entries.map((entry, index) => <div key={index} className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1.5"><span className="text-[11px] font-semibold text-[#191719]">Question {index + 1}</span><AppSelect required value={entry.questionId} onChange={e => update(index, 'questionId', e.target.value)} className="w-full rounded-lg border border-[#E7E3E0] bg-white p-3 text-xs text-[#191719]"><option value="">Choose a question</option>{QUESTIONS.map(q => <option key={q.id} value={q.id} disabled={entries.some((item, i) => i !== index && item.questionId === q.id)}>{q.label}</option>)}</AppSelect></label>
            <label className="space-y-1.5"><span className="text-[11px] font-semibold text-[#191719]">Your answer</span><input required minLength={3} maxLength={120} autoComplete="off" type="password" value={entry.answer} onChange={e => update(index, 'answer', e.target.value)} placeholder="Enter a memorable answer" className="w-full rounded-lg border border-[#E7E3E0] bg-white p-3 text-xs text-[#191719]"/></label>
          </div>)}
          <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy || entries.some(e => !e.questionId || e.answer.trim().length < 3)} className="inline-flex items-center gap-2 rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy && <Loader2 className="h-3.5 w-3.5 animate-spin"/>}Save security questions</button>{configured && <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-[#E7E3E0] px-4 py-2.5 text-xs font-semibold text-[#191719]">Cancel</button>}</div>
        </form>}
        {notice && <p role="status" className="rounded-lg bg-[#EAF5F0] p-3 text-xs text-[#F36B0B]">{notice}</p>}
        {error && <p role="alert" className="rounded-lg bg-[#FCEEEE] p-3 text-xs text-[#C43D3D]">{error}</p>}
        <p className="rounded-lg border border-[#E7E3E0] bg-[#F8F4EF] p-3 text-[11px] leading-5 text-[#777477]">Security questions add a recovery check but are weaker than passkeys or multi-factor authentication. They do not replace your password or verified email. Changing or removing them requires a recent sign-in; if asked, sign out and sign in again.</p>
      </>}
    </div>
  </section>;
}
