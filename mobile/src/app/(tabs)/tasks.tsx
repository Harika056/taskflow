import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useTasks } from '../../api/hooks';
import { STATUSES, type TaskStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { TaskCard } from '../../components/TaskCard';
import { radius, space, useColors } from '../../components/theme';
import { Chip, EmptyState, ErrorBanner } from '../../components/ui';
import { canManageTasks } from '../../lib/tasks';

export default function TasksScreen() {
  const c = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const manager = canManageTasks(user?.role);
  const params = useLocalSearchParams<{ status?: TaskStatus }>();

  const [status, setStatus] = useState<TaskStatus | undefined>(params.status);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');

  // The Home screen can open this tab pre-filtered by status.
  useEffect(() => {
    if (params.status) setStatus(params.status);
  }, [params.status]);

  // Wait 300 ms after typing stops before hitting the API.
  useEffect(() => {
    const t = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const query = useTasks({ status, q });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.content) ?? [], [query.data]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.controls}>
        <View style={[styles.search, { backgroundColor: c.inputBg, borderColor: c.border }]}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search tasks"
            placeholderTextColor={c.muted}
            style={[styles.searchInput, { color: c.text }]}
            accessibilityLabel="Search tasks"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm }}>
          <Chip label="All" selected={!status} onPress={() => setStatus(undefined)} />
          {STATUSES.map((s) => (
            <Chip key={s.key} label={s.label} selected={status === s.key} onPress={() => setStatus(s.key)} />
          ))}
        </ScrollView>
        {query.isError && (
          <ErrorBanner
            message={items.length ? 'Offline: showing your last saved tasks.' : errorMessage(query.error)}
            onRetry={() => query.refetch()}
          />
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(t) => String(t.id)}
        renderItem={({ item }) => <TaskCard task={item} showAssignee={manager} />}
        contentContainerStyle={[styles.list, items.length === 0 && { flexGrow: 1 }]}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => { query.refetch(); }} tintColor={c.primary} />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
        }}
        ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator style={{ margin: space.lg }} color={c.primary} /> : undefined}
        ListEmptyComponent={
          query.isLoading ? (
            <ActivityIndicator style={{ marginTop: space.xl }} color={c.primary} />
          ) : query.isError ? undefined : (
            <EmptyState
              icon="file-tray-outline"
              title={q || status ? 'No matching tasks' : 'No tasks yet'}
              message={manager ? 'Tap + to create one.' : 'Tasks assigned to you will show up here.'}
            />
          )
        }
      />

      {manager && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New task"
          onPress={() => router.push('/task/form')}
          style={({ pressed }) => [styles.fab, { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="add" size={28} color={c.primaryText} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xs },
  search: { flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md, gap: space.sm },
  searchInput: { flex: 1, fontSize: 16, height: '100%' },
  list: { padding: space.lg, paddingBottom: 100 },
  fab: {
    position: 'absolute',
    right: space.xl,
    bottom: space.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
