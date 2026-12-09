'use client';

/**
 * @fileOverview KYC verification flow: gate -> document details -> ID upload ->
 * liveness selfie -> review & submit. 
 */

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ShieldCheck, FileText, Camera, Loader2, AlertCircle, CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { cn } from '@/app/lib/utils';
import type { LivenessResult } from './LivenessCapture';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import type { LocaleCode } from '@/app/lib/i18n-dictionary';

// Dynamic import for the camera component to prevent face-api critical dependency warnings
const CameraCaptureModal = dynamic(() => import('./CameraCaptureModal'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[600] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-white p-8 text-center space-y-4">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#35B83A]" />
        
      </div>
    </div>
  )
});

type DocType = 'passport' | 'national_id' | 'drivers_license';
type SlotId = 'front' | 'back' | 'selfie';
type UploadState = { status: 'idle' | 'uploading' | 'done' | 'error'; key?: string; error?: string; name?: string; size?: number; type?: string };

const DOC_TYPES: { id: DocType; label: string }[] = [
  { id: 'passport', label: 'Passport' },
  { id: 'national_id', label: 'National ID' },
  { id: 'drivers_license', label: "Driver's licence" },
];
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_BYTES = 10 * 1024 * 1024;
const STEPS = ['Details', 'ID document', 'Selfie', 'Review'];

const inputCls =
  'w-full h-11 rounded-lg px-3.5 bg-white border border-[#DDE8DF] text-sm text-[#172B45] focus:outline-none focus:border-[#35B83A] focus:ring-2 focus:ring-[#35B83A]/15';
const btnCls =
  'h-10 rounded-lg px-4 bg-white border border-[#DDE8DF] text-xs font-semibold text-[#172B45] hover:border-[#B9E2BD] hover:bg-[#F2FAF3] hover:text-[#248F29] transition-colors flex items-center justify-center gap-2 disabled:opacity-40';
const primaryCls =
  'h-10 rounded-lg px-5 bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors flex items-center justify-center gap-2 disabled:opacity-40';

function validateFile(f: File, locale: LocaleCode): string | null {
  if (!ALLOWED.includes(f.type)) return c(locale, 'fileTypeError');
  if (f.size <= 0 || f.size > MAX_BYTES) return c(locale, 'fileTooLarge');
  return null;
}

function toDate(v: any): Date | null {
  if (!v) return null;
  if (typeof v === 'string') { const d = new Date(v); return isNaN(+d) ? null : d; }
  if (typeof v.toDate === 'function') return v.toDate();
  return null;
}

export default function KycTab() {
  const { locale } = useTranslation();
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile, loading: profileLoading } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const [step, setStep] = useState(0);
  const [docType, setDocType] = useState<DocType>('national_id');
  const [country, setCountry] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [files, setFiles] = useState<{ front?: File; back?: File; selfie?: Blob | File }>({});
  const [uploads, setUploads] = useState<Record<SlotId, UploadState>>({
    front: { status: 'idle' }, back: { status: 'idle' }, selfie: { status: 'idle' },
  });
  const [faceCheck, setFaceCheck] = useState<LivenessResult | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [latest, setLatest] = useState<Date | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [draftSaveError, setDraftSaveError] = useState('');
  const urlsRef = useRef<string[]>([]);

  const status: string = profile?.status?.verificationStatus || 'Not Verified';
  const canSubmitNew = status === 'Not Verified' || status === 'Rejected';

  useEffect(() => () => { urlsRef.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  useEffect(() => {
    if (!user || profileLoading || !canSubmitNew) return;
    let cancelled = false;
    let loaded = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/kyc/draft', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Saved progress could not be loaded.');
        if (cancelled) return;
        loaded = true;
        const draft = result.draft;
        if (draft) {
          if (['passport', 'national_id', 'drivers_license'].includes(draft.documentType)) setDocType(draft.documentType);
          if (typeof draft.documentCountry === 'string') setCountry(draft.documentCountry);
          if (typeof draft.documentNumber === 'string') setDocNumber(draft.documentNumber);
          if (Number.isInteger(draft.step) && draft.step >= 0 && draft.step <= 3) setStep(draft.step);
          setFaceCheck(draft.faceCheck || null);
          const restore = (key: string | null, meta: any): UploadState => key ? { status: 'done', key, name: meta?.name, size: meta?.size, type: meta?.type } : { status: 'idle' };
          setUploads({ front: restore(draft.storageKey, draft.frontMeta), back: restore(draft.backKey, draft.backMeta), selfie: restore(draft.selfieKey, draft.selfieMeta) });
        }
      } catch (error: any) {
        if (!cancelled) setDraftSaveError(error?.message || 'Saved progress could not be loaded.');
      } finally {
        if (!cancelled && loaded) setDraftReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user, profileLoading, canSubmitNew]);

  useEffect(() => {
    if (!draftReady || !user || !canSubmitNew) return;
    const timer = setTimeout(async () => {
      setDraftSaving(true);
      setDraftSaveError('');
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/kyc/draft', {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documentType: docType, documentCountry: country, documentNumber: docNumber, step,
            storageKey: uploads.front.key ?? null,
            backKey: docType === 'passport' ? null : uploads.back.key ?? null,
            selfieKey: uploads.selfie.key ?? null,
            frontMeta: uploads.front.name ? { name: uploads.front.name, size: uploads.front.size, type: uploads.front.type } : null,
            backMeta: uploads.back.name ? { name: uploads.back.name, size: uploads.back.size, type: uploads.back.type } : null,
            selfieMeta: uploads.selfie.name ? { name: uploads.selfie.name, size: uploads.selfie.size, type: uploads.selfie.type } : null,
            faceCheck,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.success !== true) throw new Error(result.error || 'Progress could not be saved.');
        setDraftSavedAt(result.savedAt || new Date().toISOString());
      } catch (error: any) {
        setDraftSaveError(error?.message || 'Progress could not be saved.');
      } finally {
        setDraftSaving(false);
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [draftReady, user, canSubmitNew, docType, country, docNumber, step, uploads, faceCheck]);

  useEffect(() => {
    if (!db || !user || status === 'Not Verified') return;
    let cancelled = false;
    getDocs(query(collection(db, `users/${user.uid}/kyc_submissions`), orderBy('createdAt', 'desc'), limit(1)))
      .then((snap) => { if (!cancelled && !snap.empty) setLatest(toDate(snap.docs[0].data().createdAt)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [db, user, status, done]);

  const makeUrl = (blob: Blob) => {
    const u = URL.createObjectURL(blob);
    urlsRef.current.push(u);
    return u;
  };

  const setUpload = (slot: SlotId, s: UploadState) => setUploads((p) => ({ ...p, [slot]: s }));

  const uploadFile = async (slot: SlotId, file: File | Blob, name: string) => {
    if (!user) return;
    const f = file instanceof File ? file : new File([file], name, { type: file.type || 'image/jpeg' });
    setUpload(slot, { status: 'uploading' });
    try {
      const token = await user.getIdToken();
      const form = new FormData();
      form.append('file', f, f.name);
      form.append('purpose', 'kyc');
      const resp = await fetch('/api/storage/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const result = await resp.json().catch(() => ({}));
      if (!resp.ok || typeof result.key !== 'string') {
        throw new Error(result.error || 'The document could not be stored. Please retry.');
      }
      setUpload(slot, { status: 'done', key: result.key, name: f.name, size: f.size, type: f.type });
    } catch (e: any) {
      setUpload(slot, { status: 'error', error: e?.message || 'Upload failed.' });
    }
  };

  const pickDoc = (slot: 'front' | 'back', file: File | undefined) => {
    if (!file) return;
    const err = validateFile(file, locale);
    if (err) { setUpload(slot, { status: 'error', error: err }); return; }
    setFiles((p) => ({ ...p, [slot]: file }));
    const url = file.type.startsWith('image/') ? makeUrl(file) : null;
    (slot === 'front' ? setFrontUrl : setBackUrl)(url);
    setSubmitError('');
    uploadFile(slot, file, file.name);
  };

  const onSelfie = (blob: Blob, result: LivenessResult) => {
    setCameraOpen(false);
    const file = blob instanceof File ? blob : new File([blob], `selfie_${Date.now()}.jpg`, { type: 'image/jpeg' });
    setFiles((p) => ({ ...p, selfie: file }));
    setFaceCheck(result);
    setSelfieUrl(makeUrl(file));
    uploadFile('selfie', file, file.name);
  };

  const retry = (slot: SlotId) => {
    const f = files[slot];
    if (f) uploadFile(slot, f, slot === 'selfie' ? `selfie_${Date.now()}.jpg` : (f as File).name);
  };

  const needsBack = docType !== 'passport';
  const detailsOk = country.trim().length >= 2 && /^[A-Za-z0-9\- /]{4,30}$/.test(docNumber.trim());
  const docsOk = uploads.front.status === 'done' && (!needsBack || uploads.back.status === 'done');
  const selfieOk = uploads.selfie.status === 'done'
    && faceCheck?.faceFound === true
    && (faceCheck?.challengeCompleted === true
      || (faceCheck?.blinkSeen === true && faceCheck?.turnSeen === true))
    && faceCheck?.livenessSkipped === false;

  const submit = async () => {
    if (!user || !db || submitting || !canSubmitNew) return;
    if (!docsOk || !selfieOk || !faceCheck) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/kyc/submit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentType: docType,
          documentCountry: country.trim(),
          documentNumber: docNumber.trim(),
          storageKey: uploads.front.key,
          backKey: needsBack ? uploads.back.key ?? null : null,
          selfieKey: uploads.selfie.key,
          faceCheck,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success !== true) {
        throw new Error(result.error || 'Your verification could not be submitted. Please try again.');
      }
      setDone(true);
      setDraftReady(false);
    } catch (e: any) {
      setSubmitError(e?.message || 'Your verification could not be submitted. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const UploadSlot = ({ slot, label }: { slot: 'front' | 'back'; label: string }) => {
    const u = uploads[slot];
    const f = files[slot];
    const preview = slot === 'front' ? frontUrl : backUrl;
    return (
      <div className="p-5 border border-[#DDE8DF] bg-[#F0F8F2] space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#35B83A]" />
          <h4 className="text-[11px] font-bold uppercase tracking-widest">{label}</h4>
        </div>
        {(f || (u.status === 'done' && u.name)) && (
          <div className="flex items-center gap-3">
            {preview && <img src={preview} alt="" className="w-16 h-16 object-cover border border-[#DDE8DF]" />}
            <div className="min-w-0 text-[11px] text-[#788596]">
              <p className="truncate font-bold text-[#172B45]">{f?.name || u.name}</p>
              <p>{((f?.size || u.size || 0) / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          </div>
        )}
        {u.status === 'uploading' && (
          <p className="text-[11px] text-[#35B83A] font-bold flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />{c(locale, "uploading")}</p>
        )}
        {u.status === 'done' && (
          <p className="text-[11px] text-[#35B83A] font-bold flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5" />{c(locale, "uploaded")}</p>
        )}
        {u.status === 'error' && (
          <div className="space-y-2">
            <p className="text-[11px] text-[#C43D3D] font-bold flex items-start gap-2"><AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />{u.error || c(locale, 'uploadFailed')}</p>
            {f && <button type="button" onClick={() => retry(slot)} className={btnCls}><RefreshCw className="w-3.5 h-3.5" />{c(locale, "retry")}</button>}
          </div>
        )}
        <label className={cn(btnCls, 'cursor-pointer', u.status === 'uploading' && 'opacity-40 pointer-events-none')}>
          <Upload className="w-3.5 h-3.5" />
          <span>{f ? c(locale, 'changeFile') : c(locale, 'chooseFile')}</span>
          <input
            type="file"
            className="hidden"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => { pickDoc(slot, e.target.files?.[0]); e.target.value = ''; }}
          />
        </label>
      </div>
    );
  };

  const statusBadge = (
    <div className={cn(
      'rounded-full px-3.5 py-1.5 border text-xs font-semibold flex items-center gap-1.5',
      status === 'Verified' ? 'bg-[#E7F7E8] border-[#B9E5BC] text-[#248F29]' :
      status === 'Pending' ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]' :
      status === 'Rejected' ? 'bg-[#FDF2F3] border-[#F3D1D4] text-[#DC2626]' :
      'bg-[#F0F8F2] border-[#DDE8DF] text-[#788596]'
    )}>
      <ShieldCheck className="w-4 h-4" />
      <span>{c(locale, 'uploadStatus')}: {c(locale, status === 'Verified' ? 'verified' : status === 'Pending' ? 'verificationPending' : status === 'Rejected' ? 'rejectedStatus' : 'notSubmitted')}</span>
    </div>
  );

  let body: React.ReactNode;
  if (profileLoading || !profile) {
    body = <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-[#788596]" /></div>;
  } else if (done || status === 'Pending' || status === 'Verified') {
    body = (
      <div className="space-y-3 text-center py-8">
        <CheckCircle2 className="w-12 h-12 text-[#35B83A] mx-auto mb-4" />
        <h4 className="text-lg font-bold uppercase tracking-tight text-[#172B45]">{c(locale, status === "Verified" ? "verificationComplete" : "verificationPending")}</h4>
        <p className="text-xs text-[#788596] leading-relaxed max-w-sm mx-auto">
          {status === 'Verified'
            ? 'Your institutional identity has been successfully validated.'
            : 'Your documentation is currently undergoing review by our compliance team. Expected timeframe: 24-48 business hours.'}
        </p>
      </div>
    );
  } else {
    body = (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-widest"><span className={draftSaveError ? 'text-[#C43D3D]' : 'text-[#788596]'} aria-live="polite">{draftSaveError || (draftSaving ? 'Saving progress…' : draftSavedAt ? `Progress saved ${new Date(draftSavedAt).toLocaleTimeString()}` : draftReady ? 'Progress autosave enabled' : 'Loading saved progress…')}</span></div>
        <ol className="flex gap-2 text-[10px] font-bold uppercase tracking-widest overflow-x-auto no-scrollbar">
          {STEPS.map((s, i) => (
            <li key={s} className={cn('px-4 py-2 border whitespace-nowrap', i === step ? 'border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5' : i < step ? 'border-[#35B83A] text-[#35B83A]' : 'border-[#DDE8DF] text-[#788596]')}>
              {i + 1}. {c(locale, i === 0 ? "kycStepDetails" : i === 1 ? "kycStepDocument" : i === 2 ? "kycStepSelfie" : "kycStepReview")}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DOC_TYPES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDocType(d.id)}
                  className={cn('py-3 border text-[10px] font-bold uppercase tracking-widest transition-all', docType === d.id ? 'border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5' : 'border-[#DDE8DF] hover:bg-[#F0F8F2]')}
                >
                  {c(locale, d.id === "passport" ? "passport" : d.id === "national_id" ? "nationalId" : "driversLicense")}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#788596]">{c(locale, "issuingCountry")}</span>
                <input className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)} placeholder={c(locale, "countryExample")} />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#788596]">{c(locale, "documentNumber")}</span>
                <input className={inputCls} value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder={c(locale, "documentNumberHint")} />
              </label>
            </div>
            <button disabled={!detailsOk} onClick={() => setStep(1)} className={primaryCls}>{c(locale, "continue")}</button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <UploadSlot slot="front" label={docType === 'passport' ? c(locale, 'photoPage') : c(locale, 'idFront')} />
              {needsBack && <UploadSlot slot="back" label={c(locale, "idBack")} />}
            </div>
            <div className="flex gap-3 pt-4 border-t border-[#F0F8F2]">
              <button onClick={() => setStep(0)} className={btnCls}>{c(locale, "back")}</button>
              <button disabled={!docsOk} onClick={() => setStep(2)} className={primaryCls}>{c(locale, "continue")}</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="text-xs text-[#788596] leading-relaxed bg-[#F0F8F2] p-4 border-l-4 border-[#35B83A] space-y-2">
              <p className="font-bold uppercase tracking-tight text-[#172B45]">{c(locale, "liveBiometricPrompt")}</p>
              <p>{c(locale, "cameraRequiredForKyc")}</p>
              <p>{c(locale, "liveChallengeChanges")}</p>
            </div>
            {(selfieUrl || uploads.selfie.status === 'done') && (
              <div className="flex items-center gap-6 p-4 border border-[#35B83A] bg-[#35B83A]/5">
                {selfieUrl ? <img src={selfieUrl} alt="Selfie" className="w-20 h-20 object-cover border border-[#DDE8DF]" /> : <div className="w-20 h-20 border border-[#DDE8DF] flex items-center justify-center text-[9px] text-[#788596]">Saved selfie</div>}
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#35B83A] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{(faceCheck?.challengeCompleted || (faceCheck?.blinkSeen && faceCheck?.turnSeen)) && !faceCheck?.livenessSkipped ? c(locale, "biometricReady") : c(locale, "cameraRequiredForKyc")}</span>
                </div>
              </div>
            )}
            <button onClick={() => setCameraOpen(true)} className={cn(btnCls, "w-full py-4 bg-[#172B45] text-white hover:bg-[#35B83A]")}>
              <Camera className="w-4 h-4 mr-2" />{uploads.selfie.status === 'done' ? c(locale, 'recaptureBiometrics') : c(locale, 'initializeSelfie')}
            </button>
            <div className="flex gap-3">
              <button onClick={() => setStep(1)} className={btnCls}>{c(locale, "back")}</button>
              <button disabled={!selfieOk} onClick={() => setStep(3)} className={primaryCls}>{c(locale, "reviewSubmission")}</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="bg-[#F0F8F2] border border-[#DDE8DF] p-6 space-y-4">
               <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#172B45] border-b border-[#DDE8DF] pb-2">{c(locale, "transmissionSummary")}</h4>
               <dl className="grid grid-cols-2 gap-y-4 text-[10px] font-bold uppercase tracking-widest">
                  <div className="space-y-1"><dt className="text-[#788596]">{c(locale, "document")}</dt><dd className="text-[#172B45]">{c(locale, docType === "passport" ? "passport" : docType === "national_id" ? "nationalId" : "driversLicense")}</dd></div>
                  <div className="space-y-1"><dt className="text-[#788596]">{c(locale, "country")}</dt><dd className="text-[#172B45]">{country}</dd></div>
                  <div className="space-y-1"><dt className="text-[#788596]">{c(locale, "documentReference")}</dt><dd className="text-[#172B45] font-mono">{docNumber}</dd></div>
                  <div className="space-y-1"><dt className="text-[#788596]">{c(locale, "selfieMode")}</dt><dd className="text-[#35B83A]">{faceCheck?.livenessSkipped ? c(locale, 'uploadMode').toUpperCase() : c(locale, 'liveBiometric').toUpperCase()}</dd></div>
               </dl>
            </div>
            {submitError && <div className="p-3 bg-[#C43D3D]/5 border border-[#C43D3D] text-[10px] font-bold uppercase text-[#C43D3D]">{submitError}</div>}
            <div className="flex gap-3">
              <button onClick={() => setStep(2)} disabled={submitting} className={btnCls}>{c(locale, "back")}</button>
              <button onClick={submit} disabled={submitting || !docsOk || !selfieOk} className={cn(primaryCls, "flex-grow py-4")}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : c(locale, "transmitVerification")}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      {cameraOpen && <CameraCaptureModal isOpen={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={onSelfie} />}
      <Card className="p-8 bg-white border-[#DDE8DF] shadow-sm space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#F0F8F2] pb-6">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "identityVerification")}</h3>
            <p className="text-[11px] text-[#788596] mt-1 uppercase font-bold tracking-wider">{c(locale, "complianceSafety")}</p>
          </div>
          {statusBadge}
        </div>
        {body}
      </Card>
    </div>
  );
}
