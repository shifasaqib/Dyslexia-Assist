import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';
import { clearResetPending } from '../lib/auth';
import { isNoInternet, isServerError, supabase } from '../lib/supabase';

const LOGO = require('../../assets/images/logo.png');

const OUTLINE = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]];
const TITLE = 'New Password';
const INPUT_BG = '#EEF6FF';
const PLACEHOLDER = '#8A9AAA';
const ERROR = '#D93025';
const CARD_BORDER = '#FFE08A';

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const goToLogin = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/login');
  };

  const endReset = async () => {
    await clearResetPending();
    await supabase.auth.signOut({ scope: 'local' });
  };

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        await clearResetPending();
        goToLogin();
      }
    })();
  }, []);

  const handleBack = () => {
    if (loading) return;
    Alert.alert('Leave without changing?', 'Your password will stay the same. You can try again later.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          await endReset();
          goToLogin();
        },
      },
    ]);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  });

  const validate = () => {
    const e: Record<string, string> = {};
    if (!PASSWORD_RULE.test(password)) {
      e.password = 'Use 8 or more characters with a small letter, a capital letter, a number and a symbol.';
    }
    if (confirm.length === 0 || confirm !== password) {
      e.confirm = 'Passwords do not match.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (loading || !validate()) return;

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      if (isNoInternet(error)) {
        Alert.alert('No internet', 'Could not connect. Please check your internet and try again.');
      } else if (error.code === 'weak_password') {
        setErrors({ password: 'This password is too weak. Please choose a stronger one.' });
      } else if (error.code === 'same_password') {
        setErrors({ password: 'Please choose a new password, not your old one.' });
      } else if (isServerError(error)) {
        Alert.alert('Please try later', 'Something went wrong on our side. Please try again in a few minutes.');
      } else {
        Alert.alert('Something went wrong', 'We could not change your password. Please try again.');
      }
      return;
    }

    await endReset();
    Alert.alert('Password changed', 'Your password has been changed!', [
      { text: 'OK', onPress: goToLogin },
    ]);
  };

  return (
    <LinearGradient
      colors={[colors.skyTop, colors.skyMid, colors.mint]}
      locations={[0, 0.5, 1]}
      style={styles.gradient}
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topRow}>
              <Image source={LOGO} style={styles.logo} resizeMode="contain" />
              <Pressable
                style={({ pressed }) => [styles.back, pressed && styles.pressed]}
                onPress={handleBack}
              >
                <Ionicons name="arrow-back" size={26} color={colors.brown} />
              </Pressable>
            </View>

            <View style={styles.titleWrap}>
              {OUTLINE.map(([x, y], i) => (
                <Text
                  key={i}
                  style={[styles.title, styles.titleOutline, { left: x, right: -x, top: y }]}
                >
                  {TITLE}
                </Text>
              ))}
              <Text style={styles.title}>{TITLE}</Text>
            </View>

            <View style={styles.card}>
              <Text style={[styles.label, styles.firstLabel]}>NEW PASSWORD</Text>
              <View style={[styles.inputRow, errors.password && styles.inputError]}>
                <TextInput
                  style={styles.rowInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 8 characters"
                  placeholderTextColor={PLACEHOLDER}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable style={styles.eye} onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={PLACEHOLDER}
                  />
                </Pressable>
              </View>
              {errors.password ? (
                <Text style={styles.errorText}>{errors.password}</Text>
              ) : (
                <Text style={styles.hintText}>
                  Use a small letter, a capital letter, a number and a symbol (like ! or @).
                </Text>
              )}

              <Text style={styles.label}>CONFIRM PASSWORD</Text>
              <View style={[styles.inputRow, errors.confirm && styles.inputError]}>
                <TextInput
                  style={styles.rowInput}
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="Type password again"
                  placeholderTextColor={PLACEHOLDER}
                  secureTextEntry={!showConfirm}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable style={styles.eye} onPress={() => setShowConfirm(!showConfirm)}>
                  <Ionicons
                    name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={PLACEHOLDER}
                  />
                </Pressable>
              </View>
              {errors.confirm && <Text style={styles.errorText}>{errors.confirm}</Text>}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                loading && styles.buttonBusy,
                pressed && !loading && styles.pressed,
              ]}
              onPress={handleSave}
              disabled={loading}
            >
              <Text style={styles.buttonText}>{loading ? 'PLEASE WAIT…' : 'SAVE PASSWORD'}</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 32 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  logo: { width: 100, height: 82 },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFC933',
    borderWidth: 2,
    borderColor: colors.yellow,
    borderBottomWidth: 5,
    borderBottomColor: colors.orangeDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { alignSelf: 'center', marginTop: 14, marginBottom: 18 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.title,
    textAlign: 'center',
  },
  titleOutline: { position: 'absolute', color: colors.white },
  card: {
    backgroundColor: colors.cardCream,
    borderWidth: 2,
    borderColor: CARD_BORDER,
    borderRadius: 22,
    padding: 18,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.navy,
    marginTop: 14,
    marginBottom: 6,
  },
  firstLabel: { marginTop: 0 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: INPUT_BG,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: INPUT_BG,
  },
  rowInput: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.navy,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  eye: { paddingHorizontal: 12, paddingVertical: 10 },
  inputError: { borderColor: ERROR },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: ERROR,
    marginTop: 4,
  },
  hintText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 17,
    borderRadius: 32,
    backgroundColor: colors.orange,
    borderBottomWidth: 6,
    borderBottomColor: colors.orangeDark,
    marginTop: 22,
  },
  buttonBusy: { opacity: 0.7 },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 1,
    color: colors.brown,
  },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
});
