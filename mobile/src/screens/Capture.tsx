import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import * as FileSystem from 'expo-file-system/legacy';
import { captureRef } from 'react-native-view-shot';
import { uploadMedia } from '../api';
import { COLORS } from '../config';
import { address, stampLines } from '../format';
import type { Job, Kind, Me, Phase } from '../types';
import { Button, ErrorBox } from '../ui';

// The photo is drawn at this size, then saved at twice it (a sharp 1440px-wide picture).
const STAMP_W = 720;

interface Pending {
  uri: string;
  kind: Kind;
  capturedAt: Date;
}

/**
 * The only way to add photos and video: the live camera. There is no gallery or file picker here,
 * and the app is not given access to the phone's photos. Photos get the stamp drawn onto the picture;
 * the same details are also saved on the server against the booking.
 */
export function Capture({ job, phase, initialKind, me, onClose }: { job: Job; phase: Phase; initialKind: Kind; me: Me; onClose: () => void }) {
  useKeepAwake();
  const cam = useRef<CameraView>(null);
  const shot = useRef<ComponentRef<typeof View>>(null);
  const [camPerm, askCam] = useCameraPermissions();
  const [micPerm, askMic] = useMicrophonePermissions();
  const [kind, setKind] = useState<Kind>(initialKind);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [toStamp, setToStamp] = useState<{ uri: string; w: number; h: number; when: Date } | null>(null);
  const [added, setAdded] = useState(0);
  const [now, setNow] = useState(new Date());
  const addr = address(job);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (camPerm && !camPerm.granted && camPerm.canAskAgain) askCam();
  }, [camPerm, askCam]);
  useEffect(() => {
    if (kind === 'video' && micPerm && !micPerm.granted && micPerm.canAskAgain) askMic();
  }, [kind, micPerm, askMic]);

  async function send(p: Pending) {
    setBusy('Uploading…');
    setError(null);
    try {
      await uploadMedia(job.ref, p.uri, phase, p.kind, p.capturedAt);
      await FileSystem.deleteAsync(p.uri, { idempotent: true });
      setPending(null);
      setAdded((n) => n + 1);
    } catch (e) {
      // Keep the file so the cleaner can try again without retaking it.
      setPending(p);
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function takePhoto() {
    if (!cam.current || busy) return;
    setError(null);
    setBusy('Saving…');
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.85, skipProcessing: false, shutterSound: true });
      setToStamp({ uri: pic.uri, w: pic.width, h: pic.height, when: new Date() });
    } catch (e) {
      setBusy(null);
      setError((e as Error).message || 'Could not take the photo.');
    }
  }

  // Once the picture has loaded inside the stamp frame, flatten the frame (picture + text) into one JPEG.
  async function stampAndSend() {
    if (!toStamp || !shot.current) return;
    const { uri, when } = toStamp;
    try {
      const outH = Math.round((STAMP_W * 2 * toStamp.h) / toStamp.w);
      const stamped = await captureRef(shot.current, { format: 'jpg', quality: 0.88, result: 'tmpfile', width: STAMP_W * 2, height: outH });
      await FileSystem.deleteAsync(uri, { idempotent: true });
      setToStamp(null);
      await send({ uri: stamped, kind: 'photo', capturedAt: when });
    } catch (e) {
      setToStamp(null);
      setBusy(null);
      setError('Could not add the stamp to the photo. Please take it again.');
    }
  }

  async function toggleRecord() {
    if (!cam.current || busy) return;
    if (recording) {
      cam.current.stopRecording();
      return;
    }
    setError(null);
    setRecording(true);
    try {
      const rec = await cam.current.recordAsync({ maxDuration: 60 });
      setRecording(false);
      if (rec?.uri) await send({ uri: rec.uri, kind: 'video', capturedAt: new Date() });
    } catch (e) {
      setRecording(false);
      setError((e as Error).message || 'Could not record the video.');
    }
  }

  async function discard() {
    if (pending) await FileSystem.deleteAsync(pending.uri, { idempotent: true });
    setPending(null);
    setError(null);
  }

  if (!camPerm) return <View style={s.fill} />;
  if (!camPerm.granted || (kind === 'video' && micPerm && !micPerm.granted)) {
    const needMic = camPerm.granted;
    return (
      <View style={[s.fill, s.center]}>
        <Text style={s.permText}>{needMic ? 'Hoodie Staff needs the microphone to record video with sound.' : 'Hoodie Staff needs the camera to take before and after photos and video.'}</Text>
        <Button title="Allow access" onPress={() => (needMic ? askMic() : askCam())} style={{ marginTop: 16 }} />
        {needMic && <Button title="Use photo instead" variant="secondary" onPress={() => setKind('photo')} style={{ marginTop: 10 }} />}
        <Button title="Close" variant="secondary" onPress={onClose} style={{ marginTop: 10 }} />
      </View>
    );
  }

  const lines = stampLines(me.name, me.email, job.ref, addr, now);
  const stampWhen = toStamp ? stampLines(me.name, me.email, job.ref, addr, toStamp.when) : lines;

  return (
    <View style={s.fill}>
      {/* Behind the camera: the picture with its stamp, drawn off to the side so it can be saved as one image. */}
      {toStamp && (
        <View ref={shot} collapsable={false} style={[s.stampFrame, { width: STAMP_W, height: (STAMP_W * toStamp.h) / toStamp.w }]}>
          <Image source={{ uri: toStamp.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onLoad={stampAndSend} />
          <View style={s.stampBar}>
            <Text style={[s.stampText, { fontSize: 22, fontWeight: '800' }]}>{stampWhen[0]}</Text>
            <Text style={[s.stampText, { fontSize: 20 }]}>{stampWhen[1]}</Text>
            <Text style={[s.stampText, { fontSize: 20 }]}>{stampWhen[2]} · {phase.toUpperCase()}</Text>
          </View>
        </View>
      )}

      <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" mode={kind === 'photo' ? 'picture' : 'video'} videoQuality="720p" onCameraReady={() => setReady(true)} />

      <View style={s.topBar}>
        <Pressable onPress={onClose} disabled={recording || !!busy} style={s.close} accessibilityRole="button" accessibilityLabel="Close camera">
          <Text style={s.closeText}>✕</Text>
        </Pressable>
        <Text style={s.phase}>{phase.toUpperCase()} · {added} added</Text>
      </View>

      <View style={s.stampLive} pointerEvents="none">
        {lines.map((l, i) => (
          <Text key={i} style={[s.stampText, i === 0 && { fontWeight: '800' }]}>{l}</Text>
        ))}
        {recording && <Text style={[s.stampText, { color: '#ff6b6b', fontWeight: '800' }]}>● REC</Text>}
      </View>

      <View style={s.bottom}>
        <ErrorBox message={error} />
        {pending && !busy ? (
          <View style={{ gap: 10 }}>
            <Button title="Try upload again" onPress={() => send(pending)} />
            <Button title="Discard and retake" variant="secondary" onPress={discard} />
          </View>
        ) : (
          <>
            {!recording && !busy && (
              <View style={s.modes}>
                {(['photo', 'video'] as const).map((k) => (
                  <Pressable key={k} onPress={() => setKind(k)} style={[s.mode, kind === k && s.modeOn]} accessibilityRole="button">
                    <Text style={[s.modeText, kind === k && { color: COLORS.ink }]}>{k === 'photo' ? 'Photo' : 'Video'}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <View style={s.shutterRow}>
              {busy ? (
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator color="#fff" size="large" />
                  <Text style={s.stampText}>{busy}</Text>
                </View>
              ) : (
                <Pressable
                  onPress={kind === 'photo' ? takePhoto : toggleRecord}
                  disabled={!ready}
                  accessibilityRole="button"
                  accessibilityLabel={kind === 'photo' ? 'Take photo' : recording ? 'Stop recording' : 'Start recording'}
                  style={[s.shutter, { opacity: ready ? 1 : 0.4 }]}
                >
                  <View style={[s.shutterInner, kind === 'video' && { backgroundColor: '#e5484d' }, recording && { borderRadius: 8, width: 32, height: 32 }]} />
                </Pressable>
              )}
            </View>
            {added > 0 && !recording && !busy && <Button title={`Done (${added} added)`} onPress={onClose} />}
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: COLORS.white },
  permText: { fontSize: 17, textAlign: 'center', color: COLORS.ink },
  stampFrame: { position: 'absolute', top: 0, left: 0, backgroundColor: '#000', overflow: 'hidden' },
  stampBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: 'rgba(0,0,0,0.55)', gap: 2 },
  stampText: { color: '#fff', fontSize: 14, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 3 },
  stampLive: { position: 'absolute', left: 12, right: 12, bottom: 210, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 10, padding: 8 },
  topBar: { position: 'absolute', top: Platform.OS === 'android' ? 36 : 54, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff', fontSize: 20 },
  phase: { color: '#fff', fontWeight: '800', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, overflow: 'hidden' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, gap: 12 },
  modes: { flexDirection: 'row', alignSelf: 'center', gap: 8 },
  mode: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)' },
  modeOn: { backgroundColor: COLORS.brand },
  modeText: { color: '#fff', fontWeight: '700' },
  shutterRow: { alignItems: 'center', minHeight: 84, justifyContent: 'center' },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
});
