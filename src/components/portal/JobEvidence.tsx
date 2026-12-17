'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CircleCheck, Video, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Alert, Button } from '@/components/ui';

type Phase = 'before' | 'after';
type Kind = 'photo' | 'video';

interface MediaItem {
  id: number;
  phase: Phase;
  kind: Kind;
  capturedAt: string;
}

export interface EvidenceUser {
  name: string;
  email: string;
}

/** The recorder format this browser can produce: MP4 on Safari, WebM elsewhere. */
function pickVideoType(): string {
  for (const t of ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function stampLines(user: EvidenceUser, job: { ref: string; address: string }, when: Date) {
  const stamp = when.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  return [`${user.name} · ${user.email}`, `${job.ref} · ${job.address}`, stamp];
}

/**
 * Before/after photos and video, shown only while a job is in progress. Files come from the live
 * camera only (no file picker), carry a stamp with the cleaner, booking and time, and are saved
 * against the booking. A job cannot be finished until there is at least one before and one after.
 */
export function JobEvidence({
  job,
  user,
  counts,
  onChange,
}: {
  job: { ref: string; address: string };
  user: EvidenceUser;
  counts: { before: number; after: number };
  onChange: () => void;
}) {
  const [camera, setCamera] = useState<{ phase: Phase; kind: Kind } | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);

  const loadMedia = useCallback(() => {
    api<{ media: MediaItem[] }>(`/api/cleaner/jobs/${job.ref}/media`).then((r) => setMedia(r.media), () => {});
  }, [job.ref]);
  useEffect(() => {
    loadMedia();
  }, [loadMedia, counts.before, counts.after]);

  return (
    <div className="mt-5 rounded-2xl border-2 border-line p-4 sm:p-5">
      <h3 className="text-xl font-semibold">Photos and video</h3>
      <p className="text-muted mt-1">
        Take these with your camera here. Each one is stamped with your name, the time and the address. Add at least one before and one after to finish the job.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(['before', 'after'] as const).map((phase) => {
          const n = counts[phase];
          return (
            <div key={phase} className="rounded-xl bg-soft p-4">
              <div className="flex items-center justify-between">
                <p className="text-lg font-semibold capitalize">{phase}</p>
                <p className={n > 0 ? 'text-brand-strong font-semibold flex items-center gap-1' : 'text-danger font-semibold'}>
                  {n > 0 ? (
                    <>
                      <CircleCheck className="size-4" aria-hidden /> {n} added
                    </>
                  ) : (
                    'Needed'
                  )}
                </p>
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setCamera({ phase, kind: 'photo' })}>
                  <Camera className="size-5" aria-hidden /> Photo
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => setCamera({ phase, kind: 'video' })}>
                  <Video className="size-5" aria-hidden /> Video
                </Button>
              </div>
              <ul className="mt-2 text-sm text-muted space-y-0.5">
                {media
                  .filter((m) => m.phase === phase)
                  .map((m) => (
                    <li key={m.id}>
                      {m.kind === 'photo' ? 'Photo' : 'Video'} · {new Date(m.capturedAt).toLocaleTimeString('en-GB')} · uploaded
                    </li>
                  ))}
              </ul>
            </div>
          );
        })}
      </div>
      {camera && (
        <CameraSheet
          key={`${camera.phase}-${camera.kind}`}
          job={job}
          user={user}
          phase={camera.phase}
          initialKind={camera.kind}
          onClose={() => {
            setCamera(null);
            onChange();
            loadMedia();
          }}
        />
      )}
    </div>
  );
}

function CameraSheet({
  job,
  user,
  phase,
  initialKind,
  onClose,
}: {
  job: { ref: string; address: string };
  user: EvidenceUser;
  phase: Phase;
  initialKind: Kind;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [kind, setKind] = useState<Kind>(initialKind);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && !navigator.mediaDevices?.getUserMedia
      ? 'This browser cannot use the camera here. Open this page in Chrome or Safari, or use the Hoodie Staff app.'
      : null,
  );
  const [pending, setPending] = useState<{ blob: Blob; kind: Kind; type: string; capturedAt: Date } | null>(null);
  const [added, setAdded] = useState(0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Open the camera (and the microphone for video). Re-opened when switching photo/video.
  useEffect(() => {
    let cancelled = false;
    stream.current?.getTracks().forEach((t) => t.stop());
    if (!navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: kind === 'video' })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
        setReady(true);
        setError(null);
      })
      .catch((e: DOMException) => {
        setError(
          e.name === 'NotAllowedError'
            ? 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.'
            : e.name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'Could not start the camera.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function send(p: { blob: Blob; kind: Kind; type: string; capturedAt: Date }) {
    setBusy(true);
    setError(null);
    try {
      const url = `/api/cleaner/jobs/${job.ref}/media?phase=${phase}&kind=${p.kind}&capturedAt=${encodeURIComponent(p.capturedAt.toISOString())}`;
      let res: Response;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': p.type, 'X-Device': navigator.userAgent.slice(0, 100) },
          body: p.blob,
          credentials: 'same-origin',
        });
      } catch {
        throw new ApiError(0, 'The upload did not go through. Check your connection and try again.');
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new ApiError(res.status, data.error || 'The upload failed. Please try again.');
      }
      setPending(null);
      setAdded((n) => n + 1);
    } catch (e) {
      setPending(p); // keep it so it can be retried without retaking
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function takePhoto() {
    const v = video.current;
    if (!v || !v.videoWidth || busy) return;
    const capturedAt = new Date();
    const w = Math.min(v.videoWidth, 1920);
    const h = Math.round((w * v.videoHeight) / v.videoWidth);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(v, 0, 0, w, h);
    // The stamp is drawn into the picture itself.
    const lines = stampLines(user, job, capturedAt);
    const size = Math.max(16, Math.round(w / 48));
    const pad = Math.round(size * 0.7);
    const barH = pad * 2 + size * 1.35 * lines.length;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => {
      ctx.font = `${i === 0 ? '700' : '400'} ${size}px system-ui, sans-serif`;
      ctx.fillText(l + (i === 2 ? ` · ${phase.toUpperCase()}` : ''), pad, h - barH + pad + i * size * 1.35, w - pad * 2);
    });
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.88));
    if (!blob) return setError('Could not save the photo. Please try again.');
    await send({ blob, kind: 'photo', type: 'image/jpeg', capturedAt });
  }

  function toggleRecord() {
    if (busy) return;
    if (recording) {
      recorder.current?.stop();
      return;
    }
    if (!stream.current) return;
    const type = pickVideoType();
    if (!type) return setError('This browser cannot record video. Use photos, or the Hoodie Staff app.');
    chunks.current = [];
    const rec = new MediaRecorder(stream.current, { mimeType: type, videoBitsPerSecond: 2_500_000 });
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
    rec.onstop = () => {
      if (timer.current) clearTimeout(timer.current);
      setRecording(false);
      const base = type.split(';')[0];
      const blob = new Blob(chunks.current, { type: base });
      if (blob.size > 0) send({ blob, kind: 'video', type: base, capturedAt: new Date() });
    };
    recorder.current = rec;
    rec.start(1000);
    setRecording(true);
    timer.current = setTimeout(() => rec.state === 'recording' && rec.stop(), 60_000); // one minute at most
  }

  const lines = stampLines(user, job, now);
  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col" role="dialog" aria-modal="true" aria-label={`Camera: ${phase}`}>
      <div className="flex items-center justify-between p-3 text-white">
        <button type="button" onClick={onClose} disabled={recording || busy} className="rounded-full bg-white/15 p-3 disabled:opacity-40" aria-label="Close camera">
          <X className="size-6" aria-hidden />
        </button>
        <p className="rounded-full bg-white/15 px-4 py-2 font-semibold uppercase">
          {phase} · {added} added
        </p>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center">
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-contain" />
        <div className="absolute left-3 right-3 bottom-3 rounded-lg bg-black/50 p-3 text-white text-sm sm:text-base pointer-events-none">
          {lines.map((l, i) => (
            <p key={i} className={i === 0 ? 'font-bold' : ''}>{l}</p>
          ))}
          {recording && <p className="font-bold text-red-400">● REC</p>}
        </div>
      </div>

      <div className="p-4 space-y-3">
        {error && <Alert tone="error">{error}</Alert>}
        {pending && !busy ? (
          <div className="flex gap-3">
            <Button size="lg" className="flex-1" onClick={() => send(pending)}>Try upload again</Button>
            <Button size="lg" variant="secondary" className="flex-1" onClick={() => { setPending(null); setError(null); }}>Discard</Button>
          </div>
        ) : (
          <>
            {!recording && !busy && (
              <div className="flex justify-center gap-2">
                {(['photo', 'video'] as const).map((k) => (
                  <button key={k} type="button" onClick={() => {
                      if (k !== kind) {
                        setReady(false);
                        setKind(k);
                      }
                    }} className={`rounded-full px-5 py-2 font-semibold ${kind === k ? 'bg-brand text-ink' : 'bg-white/15 text-white'}`}>
                    {k === 'photo' ? 'Photo' : 'Video'}
                  </button>
                ))}
              </div>
            )}
            <div className="flex justify-center min-h-20 items-center">
              {busy ? (
                <p className="text-white font-semibold">Uploading…</p>
              ) : (
                <button
                  type="button"
                  onClick={kind === 'photo' ? takePhoto : toggleRecord}
                  disabled={!ready}
                  aria-label={kind === 'photo' ? 'Take photo' : recording ? 'Stop recording' : 'Start recording'}
                  className="size-20 rounded-full border-4 border-white grid place-items-center disabled:opacity-40"
                >
                  <span className={`block ${recording ? 'size-8 rounded-md' : 'size-14 rounded-full'} ${kind === 'video' ? 'bg-red-500' : 'bg-white'}`} />
                </button>
              )}
            </div>
            {added > 0 && !recording && !busy && (
              <Button size="lg" className="w-full" onClick={onClose}>Done ({added} added)</Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
