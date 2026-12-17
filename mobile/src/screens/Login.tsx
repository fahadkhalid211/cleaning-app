import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { login } from '../api';
import { COLORS } from '../config';
import type { Me } from '../types';
import { Button, ErrorBox, text } from '../ui';

export function Login({ onDone }: { onDone: (me: Me) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError(null);
    try {
      onDone(await login(email.trim().toLowerCase(), password));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.badge}>
          <Text style={s.bolt}>⚡</Text>
        </View>
        <Text style={[text.h1, { textAlign: 'center' }]}>Hoodie Staff</Text>
        <Text style={[text.muted, { textAlign: 'center', marginBottom: 28 }]}>Sign in with the same email and password you use on the website.</Text>
        <ErrorBox message={error} />
        <Text style={text.label}>Email</Text>
        <TextInput
          style={s.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          placeholder="you@example.com"
          placeholderTextColor="#98a39d"
        />
        <Text style={[text.label, { marginTop: 14 }]}>Password</Text>
        <TextInput
          style={s.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          placeholder="Your password"
          placeholderTextColor="#98a39d"
          onSubmitEditing={submit}
        />
        <Button title="Sign in" onPress={submit} busy={busy} style={{ marginTop: 22 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  badge: { alignSelf: 'center', width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  bolt: { fontSize: 40 },
  input: { borderWidth: 1.5, borderColor: COLORS.line, borderRadius: 12, paddingHorizontal: 14, height: 52, fontSize: 17, color: COLORS.ink, marginTop: 6, backgroundColor: COLORS.white },
});
