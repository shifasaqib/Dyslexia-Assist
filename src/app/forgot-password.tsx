import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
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
import { isNoInternet, isServerError, isTooManyRequests, supabase } from '../lib/supabase';

const LOGO = require('../../assets/images/logo.png');

const OUTLINE = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]];
const TITLE = 'Forgot Password?';
const INPUT_BG = '#EEF6FF';
const PLACEHOLDER = '#8A9AAA';
const ERROR = '#D93025';
const CARD_BORDER = '#FFE08A';
const LINK_BLUE = '#1E6FB8';

const SENT_MESSAGE = 'If this email has an account, we have sent a 6-digit code.';

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (loading) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');

    setLoading(true);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    setLoading(false);

    if (sendError) {
      if (isNoInternet(sendError)) {
        Alert.alert('No internet', 'Could not connect. Please check your internet and try again.');
        return;
      }
      if (isTooManyRequests(sendError)) {
        Alert.alert('Please wait', 'Please wait a moment before asking for a new code.');
        return;
      }
      if (isServerError(sendError)) {
        Alert.alert('Please try later', 'We could not send the email right now. Please try again in a few minutes.');
        return;
      }
    }

    Alert.alert('Check your email', SENT_MESSAGE, [
      {
        text: 'OK',
        onPress: () =>
          router.push({ pathname: '/otp', params: { email: cleanEmail, mode: 'recovery' } }),
      },
    ]);
  };

  return (
    <LinearGradient
      colors={[colors.skyTop, colors.skyMid, colors.mint]}
      locations={[0, 0.5, 1]}
      style={styles.gradient}
    >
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
                onPress={() => router.back()}
              >
                <Ionicons name="arrow-back" size={26} color={colors.brown} />
              </Pressable>
            </View>

            <View style={styles.titleWrap}>
              {OUTLINE.map(([x, y], i) => (
                <Text
                  key={i}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.title, styles.titleOutline, { left: x, right: -x, top: y }]}
                >
                  {TITLE}
                </Text>
              ))}
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
                {TITLE}
              </Text>
            </View>

            <Text style={styles.subtitle}>
              Enter your email and we'll send you a 6-digit code.
            </Text>

            <View style={styles.card}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                style={[styles.input, error !== '' && styles.inputError]}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setError('');
                }}
                placeholder="you@example.com"
                placeholderTextColor={PLACEHOLDER}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {error !== '' && <Text style={styles.errorText}>{error}</Text>}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                loading && styles.buttonBusy,
                pressed && !loading && styles.pressed,
              ]}
              onPress={handleSend}
              disabled={loading}
            >
              <Text style={styles.buttonText}>{loading ? 'PLEASE WAIT…' : 'SEND CODE'}</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.footer, pressed && styles.pressed]}
              onPress={() => router.back()}
            >
              <Text style={styles.footerText}>
                <Text style={styles.footerLink}>Back to Login</Text>
              </Text>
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
  titleWrap: { alignSelf: 'stretch', marginTop: 24, marginBottom: 8 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.title,
    textAlign: 'center',
  },
  titleOutline: { position: 'absolute', color: colors.white },
  subtitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 22,
    color: colors.navy,
    textAlign: 'center',
    marginBottom: 18,
  },
  card: {
    backgroundColor: colors.white,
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
    marginBottom: 6,
  },
  input: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.navy,
    backgroundColor: INPUT_BG,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: INPUT_BG,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: ERROR },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: ERROR,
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
    marginTop: 26,
  },
  buttonBusy: { opacity: 0.7 },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 1,
    color: colors.brown,
  },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  footer: {
    backgroundColor: colors.parentIconBg,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.navy,
  },
  footerLink: {
    fontFamily: fonts.bold,
    color: LINK_BLUE,
    textDecorationLine: 'underline',
  },
});
