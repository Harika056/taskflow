import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { radius, space, useColors } from '../components/theme';
import { Button, ErrorBanner, Field } from '../components/ui';

export default function LoginScreen() {
  const c = useColors();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      // Stack.Protected moves the user to the tabs once `user` is set.
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={[styles.logo, { backgroundColor: c.primary }]}>
            <Ionicons name="checkmark-done" size={30} color={c.primaryText} />
          </View>
          <Text style={[styles.title, { color: c.text }]}>TaskFlow</Text>
          <Text style={[styles.subtitle, { color: c.muted }]}>Sign in to see and update your tasks.</Text>

          {error && (
            <View style={{ marginBottom: space.lg }}>
              <ErrorBanner message={error} />
            </View>
          )}

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="you@company.com"
            returnKeyType="next"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            placeholder="••••••••"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Button title="Sign in" onPress={submit} loading={busy} />

          <Text style={[styles.footer, { color: c.muted }]}>
            New here?{' '}
            <Link href="/register" style={{ color: c.primary, fontWeight: '700' }}>
              Create an account
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: space.xl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  logo: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 15, marginTop: 4, marginBottom: space.xl },
  footer: { textAlign: 'center', marginTop: space.xl, fontSize: 14 },
});
