import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { space, useColors } from '../components/theme';
import { Button, ErrorBanner, Field } from '../components/ui';

export default function RegisterScreen() {
  const c = useColors();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Same rules as the backend's RegisterRequest validation, checked before the request is sent.
  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Name is required.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Enter a valid email.';
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setBusy(true);
    setServerError(null);
    try {
      await register(name, email, password);
    } catch (e) {
      setServerError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.note, { color: c.muted }]}>
          New accounts start as Members. An admin can promote you to Manager.
        </Text>
        {serverError && <ErrorBanner message={serverError} />}
        <Field label="Full name" value={name} onChangeText={(t) => { setName(t); setErrors((e) => ({ ...e, name: "" })); }} error={errors.name || undefined} autoComplete="name" textContentType="name" />
        <Field
          label="Email"
          value={email}
          onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: "" })); }}
          error={errors.email || undefined}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={(t) => { setPassword(t); setErrors((e) => ({ ...e, password: "" })); }}
          error={errors.password || undefined}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button title="Create account" onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.xl, gap: space.sm, maxWidth: 480, width: '100%', alignSelf: 'center' },
  note: { fontSize: 14, marginBottom: space.md },
});
