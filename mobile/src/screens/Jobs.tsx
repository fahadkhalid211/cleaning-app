import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View, Pressable } from 'react-native';
import { getJobs } from '../api';
import { COLORS } from '../config';
import { address, dateLong, STATUS_LABEL, timeRange } from '../format';
import type { Job, Me } from '../types';
import { Button, ErrorBox, text } from '../ui';

export function Jobs({ me, onOpen, onLogout, refreshKey }: { me: Me; onOpen: (j: Job) => void; onLogout: () => void; refreshKey: number }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [today, setToday] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await getJobs();
      setJobs(r.jobs);
      setToday(r.today);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const sections = useMemo(() => {
    const by = new Map<string, Job[]>();
    for (const j of jobs ?? []) by.set(j.date, [...(by.get(j.date) ?? []), j]);
    return [...by.entries()].map(([date, data]) => ({ title: date === today ? `Today · ${dateLong(date)}` : dateLong(date), data }));
  }, [jobs, today]);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={text.h1}>My jobs</Text>
          <Text style={text.muted}>{me.name}</Text>
        </View>
        <Button title="Sign out" variant="secondary" onPress={onLogout} style={{ minHeight: 40, paddingHorizontal: 14 }} />
      </View>
      <ErrorBox message={error} />
      <SectionList
        sections={sections}
        keyExtractor={(j) => j.ref}
        contentContainerStyle={{ padding: 16, paddingTop: 4 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={jobs ? <Text style={[text.muted, { textAlign: 'center', marginTop: 40 }]}>No upcoming jobs. Pull down to refresh.</Text> : <Text style={[text.muted, { textAlign: 'center', marginTop: 40 }]}>Loading…</Text>}
        renderSectionHeader={({ section }) => <Text style={[text.label, { marginTop: 16, marginBottom: 8 }]}>{section.title}</Text>}
        renderItem={({ item: j }) => (
          <Pressable onPress={() => onOpen(j)} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]} accessibilityRole="button">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={text.h2}>{timeRange(j.startMin, j.durationMin)}</Text>
              <Text style={[s.pill, j.status === 'in_progress' && s.pillLive, j.status === 'completed' && s.pillDone]}>{STATUS_LABEL[j.status]}</Text>
            </View>
            <Text style={[text.body, { marginTop: 4 }]}>{j.serviceTitle}</Text>
            <Text style={text.muted}>{address(j)}</Text>
            <Text style={[text.muted, { marginTop: 4 }]}>{j.ref}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 20, gap: 12 },
  card: { backgroundColor: COLORS.white, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: COLORS.line, marginBottom: 10 },
  pill: { fontSize: 13, fontWeight: '700', color: COLORS.muted, backgroundColor: COLORS.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  pillLive: { backgroundColor: COLORS.brand, color: COLORS.ink },
  pillDone: { backgroundColor: '#dff7ec', color: COLORS.brandDark },
});
