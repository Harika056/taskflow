import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useDeleteTask, useProjects, useSetStatus, useTask } from '../../api/hooks';
import { STATUSES } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { radius, space, useColors } from '../../components/theme';
import { Button, Card, Centered, ErrorBanner, PriorityTag, StatusBadge } from '../../components/ui';
import { canChangeStatus, canManageTasks, dueLabel, isOverdue } from '../../lib/tasks';

export default function TaskDetailScreen() {
  const c = useColors();
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Number(rawId);
  const { user } = useAuth();
  const { data: task, isLoading, isError, error, refetch, isRefetching } = useTask(id);
  const projects = useProjects();
  const setStatus = useSetStatus();
  const del = useDeleteTask();

  if (isLoading && !task) {
    return (
      <Centered>
        <ActivityIndicator color={c.primary} />
      </Centered>
    );
  }
  if (!task) {
    return (
      <Centered>
        <ErrorBanner message={isError ? errorMessage(error) : 'Task not found.'} onRetry={() => refetch()} />
      </Centered>
    );
  }

  const manager = canManageTasks(user?.role);
  const movable = canChangeStatus(user, task);
  const overdue = isOverdue(task);
  const project = projects.data?.find((p) => p.id === task.projectId);

  const doDelete = () => {
    const run = () => del.mutate(task.id, { onSuccess: () => router.back() });
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Delete "${task.title}"?`)) run();
      return;
    }
    Alert.alert('Delete task?', `"${task.title}" will be removed for everyone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `Task #${task.id}`,
          headerRight: manager
            ? () => (
                <Pressable
                  onPress={() => router.push({ pathname: '/task/form', params: { id: String(task.id) } })}
                  accessibilityRole="button"
                  accessibilityLabel="Edit task"
                  style={{ paddingHorizontal: 8 }}
                  hitSlop={10}
                >
                  <Ionicons name="create-outline" size={22} color={c.primary} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={c.primary} />}
      >
        <View style={styles.badges}>
          <StatusBadge status={task.status} />
          <PriorityTag priority={task.priority} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>{task.title}</Text>
        {task.description ? (
          <Text style={[styles.desc, { color: c.text }]}>{task.description}</Text>
        ) : (
          <Text style={[styles.desc, { color: c.muted, fontStyle: 'italic' }]}>No description</Text>
        )}

        <Card style={{ marginTop: space.lg }}>
          <Row icon="calendar-outline" label="Due">
            <Text style={{ color: overdue ? c.danger : c.text, fontWeight: overdue ? '700' : '500' }}>
              {task.dueDate ? `${dueLabel(task.dueDate)}${overdue ? ' · Overdue' : ''}` : 'No due date'}
            </Text>
          </Row>
          <Row icon="person-outline" label="Assignee">
            <Text style={{ color: c.text }}>{task.assignee?.name ?? 'Unassigned'}</Text>
          </Row>
          <Row icon="folder-outline" label="Project">
            <Text style={{ color: c.text }}>{project?.name ?? (task.projectId ? `#${task.projectId}` : 'None')}</Text>
          </Row>
          <Row icon="create-outline" label="Created by" last>
            <Text style={{ color: c.text }}>{task.createdBy.name}</Text>
          </Row>
        </Card>

        <Text style={[styles.section, { color: c.text }]}>Status</Text>
        {setStatus.isError && <ErrorBanner message={`${errorMessage(setStatus.error)} The change was undone.`} />}
        <View style={styles.statusGrid}>
          {STATUSES.map((s) => {
            const active = task.status === s.key;
            return (
              <Pressable
                key={s.key}
                disabled={!movable || active}
                onPress={() => setStatus.mutate({ id: task.id, status: s.key })}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: !movable }}
                style={[
                  styles.statusBtn,
                  {
                    backgroundColor: active ? c.primary : c.card,
                    borderColor: active ? c.primary : c.border,
                    opacity: !movable && !active ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={{ color: active ? c.primaryText : c.text, fontWeight: '600' }}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {!movable && <Text style={{ color: c.muted, marginTop: space.sm }}>Only the assignee or a manager can move this task.</Text>}

        {manager && (
          <View style={{ marginTop: space.xl, gap: space.md }}>
            <Button
              title="Edit task"
              icon="create-outline"
              variant="secondary"
              onPress={() => router.push({ pathname: '/task/form', params: { id: String(task.id) } })}
            />
            <Button title="Delete task" icon="trash-outline" variant="danger" onPress={doDelete} loading={del.isPending} />
            {del.isError && <ErrorBanner message={errorMessage(del.error)} />}
          </View>
        )}
      </ScrollView>
    </>
  );
}

function Row({ icon, label, children, last }: { icon: keyof typeof Ionicons.glyphMap; label: string; children: ReactNode; last?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <Ionicons name={icon} size={18} color={c.muted} />
      <Text style={[styles.rowLabel, { color: c.muted }]}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: space.xl * 2 },
  badges: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', marginTop: space.md },
  desc: { fontSize: 15, lineHeight: 22, marginTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.sm },
  rowLabel: { width: 90, fontSize: 14 },
  section: { fontSize: 16, fontWeight: '700', marginTop: space.xl, marginBottom: space.md },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  statusBtn: { width: '48%', flexGrow: 1, height: 46, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
