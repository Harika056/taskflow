import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Task } from '../api/types';
import { dueLabel, isOverdue } from '../lib/tasks';
import { radius, space, useColors } from './theme';
import { PriorityTag, StatusBadge } from './ui';

function TaskCardInner({ task, showAssignee }: { task: Task; showAssignee: boolean }) {
  const c = useColors();
  const router = useRouter();
  const overdue = isOverdue(task);
  const due = dueLabel(task.dueDate);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${task.title}, ${task.status.replace('_', ' ').toLowerCase()}${overdue ? ', overdue' : ''}`}
      onPress={() => router.push(`/task/${task.id}`)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.card, borderColor: overdue ? c.danger : c.border, opacity: pressed ? 0.9 : 1 },
      ]}
    >
      <View style={styles.top}>
        <StatusBadge status={task.status} />
        <PriorityTag priority={task.priority} />
      </View>
      <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
        {task.title}
      </Text>
      <View style={styles.meta}>
        {due && (
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={14} color={overdue ? c.danger : c.muted} />
            <Text style={[styles.metaText, { color: overdue ? c.danger : c.muted }]}>
              {overdue ? `Overdue · ${due}` : due}
            </Text>
          </View>
        )}
        {showAssignee && (
          <View style={styles.metaItem}>
            <Ionicons name="person-outline" size={14} color={c.muted} />
            <Text style={[styles.metaText, { color: c.muted }]} numberOfLines={1}>
              {task.assignee?.name ?? 'Unassigned'}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export const TaskCard = memo(TaskCardInner);

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, marginBottom: space.md },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '600', marginTop: space.md, lineHeight: 22 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '60%' },
  metaText: { fontSize: 13 },
});
