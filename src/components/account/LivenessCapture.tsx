'use client';

/**
 * Browser-side KYC selfie capture using MediaPipe Face Landmarker.
 *
 * The user completes two opposite head turns and returns to centre between
 * them. No blink is required. This is a usability/liveness signal only:
 * browser-side checks can be spoofed and never approve KYC. Every submission
 * remains subject to the existing admin document and selfie review.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Camera, Loader2, AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as copy } from '@/app/lib/client-copy';

export interface LivenessResult {
  faceFound: boolean;
  /** Legacy field retained so existing saved drafts and pending submissions remain readable. */
  blinkSeen: boolean;
  turnSeen: boolean;
  livenessSkipped: boolean;
  challengeType?: 'mediapipe_face_landmarker';
  challengeCompleted?: boolean;
  actionsCompleted?: string[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (blob: Blob, result: LivenessResult) => void;
}

type Phase = 'loading' | 'unavailable' | 'running' | 'timeout';
type Stage = 'position' | 'turn_first' | 'return_first' | 'turn_other' | 'return_other' | 'final';
type Landmark = { x: number; y: number; z?: number };

interface Machine {
  stage: Stage;
  positionFrames: number;
  baselineTotal: number;
  baselineCount: number;
  baseline: number;
  firstDirection: -1 | 1 | 0;
  movementFrames: number;
  centreFrames: number;
  deadline: number;
  actions: string[];
}

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const LIMIT_MS = 30000;
const TICK_MS = 120;
const MAX_WIDTH = 1280;

const newMachine = (): Machine => ({
  stage: 'position',
  positionFrames: 0,
  baselineTotal: 0,
  baselineCount: 0,
  baseline: 0.5,
  firstDirection: 0,
  movementFrames: 0,
  centreFrames: 0,
  deadline: 0,
  actions: [],
});

async function createLandmarker(): Promise<any> {
  // Browser-native ESM import keeps MediaPipe out of the Next.js server bundle.
  // @ts-ignore - URL import is intentionally resolved by the browser at runtime.
  const imported = await import(/* webpackIgnore: true */ 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  // The bundle's export shape differs between CDN transforms; support both.
  const vision = imported.FilesetResolver ? imported : (imported.default ?? imported);
  const FilesetResolver = vision.FilesetResolver ?? imported.FilesetResolver;
  const FaceLandmarker = vision.FaceLandmarker ?? imported.FaceLandmarker;
  if (!FilesetResolver || !FaceLandmarker) throw new Error('MediaPipe vision exports are unavailable.');
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numFaces: 2,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  });
}

export default function LivenessCapture({ isOpen, onClose, onCapture }: Props) {
  const { locale } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aliveRef = useRef(false);
  const machineRef = useRef<Machine>(newMachine());
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  const [phase, setPhase] = useState<Phase>('loading');
  const [reason, setReason] = useState('');
  const [prompt, setPrompt] = useState(copy(locale, 'loadingFaceChecks'));
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [completed, setCompleted] = useState(0);
  const [runId, setRunId] = useState(0);

  const stopAll = useCallback(() => {
    aliveRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    try { landmarkerRef.current?.close?.(); } catch { /* already released */ }
    landmarkerRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const capture = useCallback((machine: Machine) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) return;
    // Capture the original, unmirrored camera frame for compliance review.
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setPhase('unavailable');
        setReason(copy(locale, 'captureFailed'));
        return;
      }
      const actions = [...machine.actions];
      stopAll();
      onCaptureRef.current(blob, {
        faceFound: true,
        blinkSeen: false,
        turnSeen: true,
        livenessSkipped: false,
        challengeType: 'mediapipe_face_landmarker',
        challengeCompleted: actions.length === 4,
        actionsCompleted: actions,
      });
    }, 'image/jpeg', 0.9);
  }, [stopAll, locale]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    aliveRef.current = true;
    machineRef.current = newMachine();
    setCompleted(0);
    setSecondsLeft(null);
    setPhase('loading');
    setPrompt(copy(locale, 'loadingFaceChecks'));

    const fail = (message: string) => {
      if (cancelled) return;
      stopAll();
      setReason(message);
      setPhase('unavailable');
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        fail(copy(locale, 'cameraUnsupported'));
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        fail(copy(locale, 'cameraDenied'));
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        fail(copy(locale, 'cameraUnsupported'));
        return;
      }
      video.srcObject = stream;
      try {
        await video.play();
        if (video.readyState < 2) {
          await new Promise<void>((resolve, reject) => {
            const timeout = window.setTimeout(() => reject(new Error('Camera did not start.')), 8000);
            video.onloadeddata = () => { window.clearTimeout(timeout); resolve(); };
          });
        }
      } catch {
        fail(copy(locale, 'cameraDenied'));
        return;
      }

      try {
        landmarkerRef.current = await createLandmarker();
      } catch {
        fail(copy(locale, 'faceModelsFailed'));
        return;
      }
      if (cancelled) return;

      setPhase('running');
      const machine = machineRef.current;
      machine.deadline = Date.now() + LIMIT_MS;

      const tick = () => {
        if (cancelled || !aliveRef.current) return;
        const currentVideo = videoRef.current;
        if (currentVideo && currentVideo.readyState >= 2 && landmarkerRef.current) {
          try {
            const result = landmarkerRef.current.detectForVideo(currentVideo, performance.now());
            const faces = result?.faceLandmarks || [];
            const now = Date.now();

            const remaining = Math.max(0, Math.ceil((machine.deadline - now) / 1000));
            setSecondsLeft(remaining);
            if (now > machine.deadline) {
              stopAll();
              setPhase('timeout');
              return;
            }

            if (faces.length !== 1) {
              machine.positionFrames = 0;
              machine.movementFrames = 0;
              machine.centreFrames = 0;
              setPrompt(copy(locale, faces.length > 1 ? 'onePerson' : 'showFace'));
            } else {
              const points = faces[0] as Landmark[];
              const xs = points.map((point) => point.x);
              const ys = points.map((point) => point.y);
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const minY = Math.min(...ys);
              const maxY = Math.max(...ys);
              const width = maxX - minX;
              const cx = (minX + maxX) / 2;
              const cy = (minY + maxY) / 2;
              const faceLarge = width >= 0.20;
              const centred = cx >= 0.30 && cx <= 0.70 && cy >= 0.25 && cy <= 0.75;
              const leftEye = points[33];
              const rightEye = points[263];
              const nose = points[1];
              const eyeWidth = Math.abs(rightEye.x - leftEye.x);
              const noseRatio = eyeWidth > 0 ? (nose.x - Math.min(leftEye.x, rightEye.x)) / eyeWidth : 0.5;

              if (!faceLarge) {
                machine.positionFrames = 0;
                setPrompt(copy(locale, 'moveCloser'));
              } else if (!centred) {
                machine.positionFrames = 0;
                setPrompt(copy(locale, 'centerFace'));
              } else if (machine.stage === 'position') {
                machine.baselineTotal += noseRatio;
                machine.baselineCount += 1;
                machine.positionFrames += 1;
                setPrompt(copy(locale, 'holdStill'));
                if (machine.positionFrames >= 6) {
                  machine.baseline = machine.baselineTotal / machine.baselineCount;
                  machine.stage = 'turn_first';
                  machine.deadline = Date.now() + LIMIT_MS;
                  setPrompt(copy(locale, 'livenessTurnFirst'));
                }
              } else {
                const delta = noseRatio - machine.baseline;
                const moved = Math.abs(delta) >= 0.065;
                const centredAgain = Math.abs(delta) <= 0.035;

                if (machine.stage === 'turn_first') {
                  setPrompt(copy(locale, 'livenessTurnFirst'));
                  machine.movementFrames = moved ? machine.movementFrames + 1 : 0;
                  if (machine.movementFrames >= 2) {
                    machine.firstDirection = delta < 0 ? -1 : 1;
                    machine.actions.push('turn_first_side');
                    machine.stage = 'return_first';
                    machine.movementFrames = 0;
                    machine.centreFrames = 0;
                    setCompleted(1);
                    setPrompt(copy(locale, 'livenessReturnCenter'));
                  }
                } else if (machine.stage === 'return_first') {
                  setPrompt(copy(locale, 'livenessReturnCenter'));
                  machine.centreFrames = centredAgain ? machine.centreFrames + 1 : 0;
                  if (machine.centreFrames >= 3) {
                    machine.actions.push('return_center');
                    machine.stage = 'turn_other';
                    machine.centreFrames = 0;
                    setCompleted(2);
                    setPrompt(copy(locale, 'livenessTurnOther'));
                  }
                } else if (machine.stage === 'turn_other') {
                  setPrompt(copy(locale, 'livenessTurnOther'));
                  const opposite = moved && (delta < 0 ? -1 : 1) !== machine.firstDirection;
                  machine.movementFrames = opposite ? machine.movementFrames + 1 : 0;
                  if (machine.movementFrames >= 2) {
                    machine.actions.push('turn_opposite_side');
                    machine.stage = 'return_other';
                    machine.movementFrames = 0;
                    machine.centreFrames = 0;
                    setPrompt(copy(locale, 'livenessReturnCenter'));
                  }
                } else if (machine.stage === 'return_other') {
                  setPrompt(copy(locale, 'livenessCompleteHold'));
                  machine.centreFrames = centredAgain ? machine.centreFrames + 1 : 0;
                  if (machine.centreFrames >= 3) {
                    machine.actions.push('return_center');
                    machine.stage = 'final';
                    setCompleted(3);
                    setPrompt(copy(locale, 'lookStraight'));
                  }
                } else if (machine.stage === 'final') {
                  if (faceLarge && centred && centredAgain) {
                    capture(machine);
                    return;
                  }
                  setPrompt(copy(locale, 'lookStraight'));
                }
              }
            }
          } catch {
            // Ignore a transient frame-analysis error and keep the camera active.
          }
        }
        if (!cancelled && aliveRef.current) timerRef.current = setTimeout(tick, TICK_MS);
      };

      tick();
    })();

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [isOpen, runId, stopAll, capture, locale]);

  const close = () => {
    stopAll();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-[#172B45]/80 p-4 backdrop-blur-md">
      <div className="flex max-h-[min(90dvh,760px)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-y-auto rounded-2xl border border-[#DDE8DF] bg-white shadow-2xl">
        <div className="p-4 border-b border-[#F0F8F2] flex justify-between items-center bg-[#F0F8F2]">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#35B83A]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">{copy(locale, 'selfieCheck')}</span>
          </div>
          <button onClick={close} aria-label={copy(locale, 'close')} className="text-[#788596] hover:text-[#172B45] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {phase === 'unavailable' ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#C43D3D] shrink-0" />
              <p className="text-[12px] text-[#172B45] leading-relaxed">{reason}</p>
            </div>
            <button onClick={() => setRunId((value) => value + 1)} className="w-full py-3 border border-[#DDE8DF] text-[10px] font-bold uppercase tracking-widest hover:bg-[#F0F8F2]">
              {copy(locale, 'tryAgain')}
            </button>
            <p className="text-[10px] text-[#788596] leading-relaxed">{copy(locale, 'cameraRequiredForKyc')}</p>
          </div>
        ) : (
          <>
            <div className="relative aspect-square w-full bg-[#172B45] flex items-center justify-center overflow-hidden">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
              <div className="absolute inset-0 border-[30px] border-[#172B45]/40 pointer-events-none">
                <div className="w-full h-full border-2 border-white/30 border-dashed rounded-[45%]" />
              </div>
              {phase === 'loading' && (
                <div className="absolute inset-0 bg-[#172B45]/70 flex flex-col items-center justify-center gap-3 text-white">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">{copy(locale, 'loadingFaceChecks')}</span>
                </div>
              )}
              {phase === 'timeout' && (
                <div className="absolute inset-0 bg-[#172B45]/80 flex flex-col items-center justify-center gap-4 text-white p-6 text-center">
                  <p className="text-[12px] font-bold">{copy(locale, 'timeoutTryAgain')}</p>
                  <button onClick={() => setRunId((value) => value + 1)} className="px-6 py-3 bg-white text-[#172B45] text-[10px] font-bold uppercase tracking-widest">
                    {copy(locale, 'tryAgain')}
                  </button>
                </div>
              )}
            </div>

            <canvas ref={canvasRef} className="hidden" />
            <div className="p-5 space-y-4">
              <div aria-live="polite" className="min-h-[3rem]">
                <p className="text-[13px] font-bold text-[#172B45] leading-snug">{phase === 'running' ? prompt : ''}</p>
                {phase === 'running' && <p className="mt-1 text-[10px] text-[#788596]">{copy(locale, 'livenessMediaPipeNotice')}</p>}
                {secondsLeft !== null && phase === 'running' && (
                  <p className="text-[10px] text-[#788596] mt-1 uppercase font-bold tracking-wider">{copy(locale, 'secondsLeft', { seconds: secondsLeft })}</p>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
                {[1, 2, 3].map((step) => (
                  <span key={step} className={completed >= step ? 'text-[#35B83A] flex items-center gap-1' : 'text-[#788596] flex items-center gap-1'}>
                    {completed >= step ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 border border-[#DDE8DF] inline-block" />}
                    {step === 1 ? 'Turn' : step === 2 ? 'Return' : 'Other side'}
                  </span>
                ))}
              </div>
              <p className="text-[10px] text-[#788596] leading-relaxed">{copy(locale, 'livenessPrivacy')}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
