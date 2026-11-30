import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useUpdateProfile } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { radius, space, useColors } from '../../components/theme';
import { Button, Card, Field } from '../../components/ui';
import { API_URL } from '../../lib/config';

const ROLE_INFO = {
  ADMIN: 'Full access: all tasks, projects and users.',
  MANAGER: 'Can create, edit, assign and delete tasks.',
  MEMBER: 'Sees and updates tasks assigned to you.',
} as const;

export default function ProfileScreen() {
  const c = useColors();
  const { user, logout, setUser } = useAuth();
  const update = useUpdateProfile();
  const [name, setName] = useState(user?.name ?? '');
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const save = () => {
    setSaved(false);
    update.mutate(name.trim(), {
      onSuccess: (u) => {
        setUser(u);
        setSaved(true);
      },
    });
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      logout();
      return;
    }
    Alert.alert('Sign out?', 'You will need to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: c.primary }]}>
          <Text style={[styles.initials, { color: c.primaryText }]}>
            {user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.name, { color: c.text }]}>{user.name}</Text>
        <Text style={{ color: c.muted }}>{user.email}</Text>
      </View>

      <Card style={{ marginBottom: space.lg }}>
        <Text style={[styles.cardLabel, { color: c.muted }]}>Role</Text>
        <Text style={[styles.role, { color: c.text }]}>{user.role.charAt(0) + user.role.slice(1).toLowerCase()}</Text>
        <Text style={{ color: c.muted, marginTop: 2 }}>{ROLE_INFO[user.role]}</Text>
      </Card>

      <Card style={{ marginBottom: space.lg }}>
        <Field
          label="Display name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            setSaved(false);
          }}
          error={update.isError ? errorMessage(update.error) : undefined}
        />
        <Button
          title={saved ? 'Saved' : 'Save name'}
          variant="secondary"
          onPress={save}
          loading={update.isPending}
          disabled={!name.trim() || name.trim() === user.name}
        />
      </Card>

      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmLogout} />
      <Text style={[styles.server, { color: c.muted }]}>Server: {API_URL}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: space.xl * 2 },
  header: { alignItems: 'center', marginVertical: space.xl },
  avatar: { width: 72, height: 72, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  initials: { fontSize: 26, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '700' },
  cardLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  role: { fontSize: 18, fontWeight: '700', marginTop: 4 },
  server: { textAlign: 'center', fontSize: 12, marginTop: space.lg },
});
