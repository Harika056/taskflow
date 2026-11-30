import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useStats, useTasks } from '../../api/hooks';
import { STATUSES } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { TaskCard } from '../../components/TaskCard';
import { radius, space, useColors } from '../../components/theme';
import { Button, ErrorBanner } from '../../components/ui';
import { canManageTasks, sortForToday } from '../../lib/tasks';

export default function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const manager = canManageTasks(user?.role);
  const stats = useStats();
  const tasks = useTasks({});

  // "Up next": open tasks, overdue first, then by priority and due date.
  const upNext = useMemo(() => {
    const all = tasks.data?.pages.flatMap((p) => p.content) ?? [];
    return sortForToday(all.filter((t) => t.status !== 'DONE')).slice(0, 5);
  }, [tasks.data]);

  const refreshing = stats.isRefetching || tasks.isRefetching;
  const onRefresh = () => {
    stats.refetch();
    tasks.refetch();
  };
  const s = stats.data;
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
    >
      <Text style={[styles.hello, { color: c.text }]}>Hi, {firstName}</Text>
      <Text style={{ color: c.muted, marginBottom: space.lg }}>
        {manager ? 'Here is how the team is doing.' : 'Here is what is on your plate.'}
      </Text>

      {stats.isError && !s && <ErrorBanner message={errorMessage(stats.error)} onRetry={onRefresh} />}

      <View style={styles.tiles}>
        <Tile label={manager ? 'All tasks' : 'My tasks'} value={s?.total} color={c.primary} />
        <Tile label="Overdue" value={s?.overdue} color={c.danger} />
      </View>

      <View style={[styles.statusRow, { backgroundColor: c.card, borderColor: c.border }]}>
        {STATUSES.map(({ key, label }) => (
          <Pressable
            key={key}
            style={styles.statusCell}
            onPress={() => router.push({ pathname: '/tasks', params: { status: key } })}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${s?.byStatus[key] ?? 0} tasks`}
          >
            <Text style={[styles.statusNum, { color: c.text }]}>{s?.byStatus[key] ?? '–'}</Text>
            <Text style={[styles.statusLabel, { color: c.muted }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionHead}>
        <Text style={[styles.section, { color: c.text }]}>Up next</Text>
        <Pressable onPress={() => router.push('/tasks')} hitSlop={8}>
          <Text style={{ color: c.primary, fontWeight: '600' }}>See all</Text>
        </Pressable>
      </View>

      {upNext.length === 0 && !tasks.isLoading ? (
        <Text style={{ color: c.muted }}>Nothing open. Nice work.</Text>
      ) : (
        upNext.map((t) => <TaskCard key={t.id} task={t} showAssignee={manager} />)
      )}

      {manager && (
        <Button title="New task" icon="add" onPress={() => router.push('/task/form')} style={{ marginTop: space.sm }} />
      )}
    </ScrollView>
  );
}

function Tile({ label, value, color }: { label: string; value?: number; color: string }) {
  const c = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.tileValue, { color }]}>{value ?? '–'}</Text>
      <Text style={{ color: c.muted, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: space.xl * 2 },
  hello: { fontSize: 26, fontWeight: '800' },
  tiles: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  tile: { flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: space.lg },
  tileValue: { fontSize: 32, fontWeight: '800' },
  statusRow: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, marginTop: space.md, paddingVertical: space.md },
  statusCell: { flex: 1, alignItems: 'center' },
  statusNum: { fontSize: 20, fontWeight: '700' },
  statusLabel: { fontSize: 12, marginTop: 2 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xl, marginBottom: space.md },
  section: { fontSize: 18, fontWeight: '700' },
});
