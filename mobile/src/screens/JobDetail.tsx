import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { advanceJob, getJobs, getMedia } from '../api';
import { COLORS } from '../config';
import { address, dateLong, STATUS_LABEL, timeRange } from '../format';
import type { Job, Kind, MediaItem, Phase } from '../types';
import { Button, Card, ErrorBox, text } from '../ui';

const NEXT: Record<string, { to: string; label: string } | undefined> = {
  confirmed: { to: 'on_the_way', label: "I'm on my way" },
  on_the_way: { to: 'in_progress', label: 'Start the job' },
};

export function JobDetail({
  job: initial,
  onBack,
  onCapture,
  captureTick,
}: {
  job: Job;
  onBack: () => void;
  onCapture: (job: Job, phase: Phase, kind: Kind) => void;
  captureTick: number;
}) {
  const [job, setJob] = useState(initial);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const j = (await getJobs()).jobs.find((x) => x.ref === initial.ref);
      if (j) setJob(j);
      if ((j ?? initial).status === 'in_progress') setMedia((await getMedia(initial.ref)).media);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [initial]);

  // Refresh on open and each time the camera closes, so the counts always match the server.
  useEffect(() => {
    refresh();
  }, [refresh, captureTick]);

  async function advance(to: string) {
    setBusy(true);
    setError(null);
    try {
      await advanceJob(job.ref, to);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function finish() {
    Alert.alert('Finish this job?', 'Once finished you will not be able to add more photos or video.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Finish job', onPress: () => advance('completed') },
    ]);
  }

  const next = NEXT[job.status];
  const live = job.status === 'in_progress';
  const ready = job.evidence.before > 0 && job.evidence.after > 0;
  const addr = address(job);
  const rooms = Object.entries(job.rooms).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ');

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={s.top}>
        <Button title="‹ Back" variant="secondary" onPress={onBack} style={{ minHeight: 40, paddingHorizontal: 14 }} />
        <Text style={[text.h2, { marginLeft: 12 }]}>{job.ref}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <ErrorBox message={error} />

        <Card>
          <Text style={text.label}>{STATUS_LABEL[job.status]}</Text>
          <Text style={[text.h1, { marginTop: 4 }]}>{timeRange(job.startMin, job.durationMin)}</Text>
          <Text style={text.muted}>{dateLong(job.date)}</Text>
          <Text style={[text.body, { marginTop: 10 }]}>{job.serviceTitle}</Text>
          {!!rooms && <Text style={text.muted}>{rooms}</Text>}
          {job.addons.length > 0 && <Text style={text.muted}>Extras: {job.addons.map((a) => (a.qty ? `${a.name} ×${a.qty}` : a.name)).join(', ')}</Text>}
        </Card>

        <Card>
          <Text style={text.label}>Address</Text>
          <Pressable onPress={() => Linking.openURL(`geo:0,0?q=${encodeURIComponent(addr)}`)} accessibilityRole="link">
            <Text style={[text.body, { color: COLORS.brandDark, fontWeight: '600', marginTop: 4 }]}>{addr}</Text>
            <Text style={text.muted}>Tap to open in Maps</Text>
          </Pressable>
          <Text style={[text.label, { marginTop: 12 }]}>Access</Text>
          <Text style={text.body}>{job.accessMethod}{job.accessNotes ? ` · ${job.accessNotes}` : ''}</Text>
          {job.hasPets && <Text style={[text.body, { marginTop: 6 }]}>🐾 Pets at home</Text>}
          {!!job.notes && (
            <>
              <Text style={[text.label, { marginTop: 12 }]}>Notes</Text>
              <Text style={text.body}>{job.notes}</Text>
            </>
          )}
          {job.customer && (
            <>
              <Text style={[text.label, { marginTop: 12 }]}>Customer</Text>
              <Pressable onPress={() => Linking.openURL(`tel:${job.customer!.phone}`)} accessibilityRole="link">
                <Text style={text.body}>{job.customer.name} · <Text style={{ color: COLORS.brandDark, fontWeight: '600' }}>{job.customer.phone}</Text></Text>
              </Pressable>
            </>
          )}
        </Card>

        {/* Only while the job is running. Hidden before it starts and again once it is finished. */}
        {live && (
          <Card>
            <Text style={text.h2}>Photos and video</Text>
            <Text style={[text.muted, { marginBottom: 10 }]}>Taken with this app's camera and stamped with your name, the time and the address. Add at least one before and one after.</Text>
            {(['before', 'after'] as const).map((phase) => {
              const list = media.filter((m) => m.phase === phase);
              return (
                <View key={phase} style={s.phase}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[text.h2, { textTransform: 'capitalize' }]}>{phase}</Text>
                    <Text style={[s.count, list.length > 0 && { color: COLORS.brandDark }]}>{list.length > 0 ? `✓ ${list.length} added` : 'Needed'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <Button title="📷 Photo" variant="secondary" onPress={() => onCapture(job, phase, 'photo')} style={{ flex: 1 }} />
                    <Button title="🎥 Video" variant="secondary" onPress={() => onCapture(job, phase, 'video')} style={{ flex: 1 }} />
                  </View>
                  {list.map((m) => (
                    <Text key={m.id} style={[text.muted, { marginTop: 6 }]}>
                      {m.kind === 'photo' ? '📷' : '🎥'} {new Date(m.capturedAt).toLocaleTimeString('en-GB')} · uploaded
                    </Text>
                  ))}
                </View>
              );
            })}
          </Card>
        )}

        {next && <Button title={next.label} onPress={() => advance(next.to)} busy={busy} />}
        {live && (
          <>
            <Button title="Finish job" onPress={finish} busy={busy} disabled={!ready} />
            {!ready && <Text style={[text.muted, { textAlign: 'center' }]}>Add a before and an after photo or video to finish the job.</Text>}
          </>
        )}
        {job.status === 'completed' && <Text style={[text.body, { textAlign: 'center', color: COLORS.brandDark, fontWeight: '700' }]}>✓ This job is finished.</Text>}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingTop: 16 },
  phase: { borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 12, marginTop: 12 },
  count: { fontSize: 14, fontWeight: '700', color: COLORS.error },
});
