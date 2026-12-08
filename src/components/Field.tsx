/** Labelled text field used on the sign-in and reset-password screens. */
import { StyleSheet, TextInput, View } from 'react-native';
import { colors, fonts, radius } from '@/theme';
import { T } from './ui';

export function Field({ label, value, onChange, placeholder, autoComplete, keyboard, secure, onSubmit }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string;
  autoComplete?: 'name' | 'email' | 'new-password' | 'current-password'; keyboard?: 'email-address'; secure?: boolean; onSubmit?: () => void;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <T w={700} size={11.5} color={colors.muted} style={{ letterSpacing: 0.6, marginBottom: 6 }}>{label.toUpperCase()}</T>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.faint} style={styles.input}
        autoCapitalize={autoComplete === 'name' ? 'words' : 'none'} autoCorrect={false} autoComplete={autoComplete} keyboardType={keyboard}
        secureTextEntry={secure} onSubmitEditing={onSubmit} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
