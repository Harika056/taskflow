import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useCreateTask, useProjects, useTask, useUpdateTask, useUsers } from '../../api/hooks';
import { PRIORITIES, type Priority } from '../../api/types';
import { space, useColors } from '../../components/theme';
import { Button, Centered, Chip, ErrorBanner, Field } from '../../components/ui';
import { isValidIsoDate, toIsoDate } from '../../lib/tasks';

/** Create a task (no `id` param) or edit one (`?id=12`). Managers and admins only. */
export default function TaskFormScreen() {
  const c = useColors();
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const editId = rawId ? Number(rawId) : undefined;
  const editing = editId !== undefined;

  const existing = useTask(editId ?? 0, editing);
  const users = useUsers(true);
  const projects = useProjects();
  const create = useCreateTask();
  const update = useUpdateTask(editId ?? 0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState<number | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(!editing);

  // Fill the form once when editing an existing task.
  useEffect(() => {
    const t = existing.data;
    if (!editing || loaded || !t || existing.isPlaceholderData) return;
    setTitle(t.title);
    setDescription(t.description ?? '');
    setPriority(t.priority);
    setDueDate(t.dueDate ?? '');
    setAssigneeId(t.assignee?.id ?? null);
    setProjectId(t.projectId);
    setLoaded(true);
  }, [editing, loaded, existing.data, existing.isPlaceholderData]);

  const mutation = editing ? update : create;

  const submit = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Title is required.';
    if (dueDate && !isValidIsoDate(dueDate)) e.dueDate = 'Use the format YYYY-MM-DD.';
    setErrors(e);
    if (Object.keys(e).length) return;

    // PUT replaces every field on the backend, so the full task is always sent.
    mutation.mutate(
      {
        title: title.trim(),
        description: description.trim() || null,
        priority,
        dueDate: dueDate || null,
        assigneeId,
        projectId,
      },
      {
        onSuccess: (task) => {
          if (editing) router.back();
          else router.replace(`/task/${task.id}`);
        },
      },
    );
  };

  if (editing && !loaded) {
    return (
      <Centered>
        {existing.isError ? <ErrorBanner message={errorMessage(existing.error)} /> : <ActivityIndicator color={c.primary} />}
      </Centered>
    );
  }

  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return toIsoDate(d);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: editing ? 'Edit task' : 'New task' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {mutation.isError && (
          <View style={{ marginBottom: space.lg }}>
            <ErrorBanner message={errorMessage(mutation.error)} />
          </View>
        )}

        <Field label="Title" value={title} onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: "" })); }} error={errors.title || undefined} placeholder="e.g. Fix checkout bug" />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          multiline
          placeholder="What needs to be done?"
        />

        <Text style={[styles.label, { color: c.muted }]}>Priority</Text>
        <View style={styles.chips}>
          {PRIORITIES.map((p) => (
            <Chip key={p} label={p.charAt(0) + p.slice(1).toLowerCase()} selected={priority === p} onPress={() => setPriority(p)} />
          ))}
        </View>

        <Field
          label="Due date"
          value={dueDate}
          onChangeText={(t) => { setDueDate(t); setErrors((e) => ({ ...e, dueDate: "" })); }}
          error={errors.dueDate || undefined}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
          maxLength={10}
        />
        <View style={[styles.chips, { marginTop: -space.sm }]}>
          <Chip label="Today" selected={dueDate === day(0)} onPress={() => setDueDate(day(0))} />
          <Chip label="Tomorrow" selected={dueDate === day(1)} onPress={() => setDueDate(day(1))} />
          <Chip label="In a week" selected={dueDate === day(7)} onPress={() => setDueDate(day(7))} />
          <Chip label="None" selected={!dueDate} onPress={() => setDueDate('')} />
        </View>

        <Text style={[styles.label, { color: c.muted }]}>Assignee</Text>
        {users.isLoading ? (
          <ActivityIndicator color={c.primary} style={{ alignSelf: 'flex-start', marginBottom: space.lg }} />
        ) : (
          <View style={styles.wrap}>
            <Chip label="Unassigned" selected={assigneeId === null} onPress={() => setAssigneeId(null)} />
            {users.data?.map((u) => (
              <Chip key={u.id} label={u.name} selected={assigneeId === u.id} onPress={() => setAssigneeId(u.id)} />
            ))}
          </View>
        )}

        <Text style={[styles.label, { color: c.muted }]}>Project</Text>
        <View style={styles.wrap}>
          <Chip label="None" selected={projectId === null} onPress={() => setProjectId(null)} />
          {projects.data?.map((p) => (
            <Chip key={p.id} label={p.name} selected={projectId === p.id} onPress={() => setProjectId(p.id)} />
          ))}
        </View>

        <Button title={editing ? 'Save changes' : 'Create task'} onPress={submit} loading={mutation.isPending} style={{ marginTop: space.md }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: space.xl * 2 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm, marginBottom: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm, marginBottom: space.lg },
});
