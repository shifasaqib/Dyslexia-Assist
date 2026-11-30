import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../constants/theme';

const LOGO = require('../../assets/images/logo.png');

const OUTLINE = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]];
const TITLE = 'About';
const CARD_BORDER = '#FFE08A';
const VERSION = Constants.expoConfig?.version ?? '1.0.0';

const SECTIONS: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }[] = [
  {
    icon: 'book',
    title: 'What it does',
    text:
      'Scan a page, make it simpler, and listen to it with the words lighting up. ' +
      'Tap a word to see its parts (syllables). Then practise with a spelling check ' +
      'and fill-the-gap questions.',
  },
  {
    icon: 'heart',
    title: 'Please note',
    text: 'Dyslexia Assist is a support tool, not a diagnosis tool.',
  },
  {
    icon: 'lock-closed',
    title: 'Privacy',
    text: "We only keep your child's name, age and buddy. No ads.",
  },
  {
    icon: 'people',
    title: 'Made by',
    text:
      'Shifa Saqib and Marium Saba\n' +
      'Supervisor: Dr. Shahzad Haroon\n' +
      'SZABIST University Karachi, Final Year Project 2026',
  },
];

export default function About() {
  const router = useRouter();

  return (
    <LinearGradient
      colors={[colors.skyTop, colors.skyMid, colors.mint]}
      locations={[0, 0.5, 1]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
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
                style={[styles.title, styles.titleOutline, { left: x, right: -x, top: y }]}
              >
                {TITLE}
              </Text>
            ))}
            <Text style={styles.title}>{TITLE}</Text>
          </View>

          <Text style={styles.appName}>Dyslexia Assist</Text>
          <Text style={styles.version}>Version {VERSION}</Text>

          {SECTIONS.map((section) => (
            <View key={section.title} style={styles.card}>
              <View style={styles.cardHead}>
                <Ionicons name={section.icon} size={20} color={colors.orangeDark} />
                <Text style={styles.cardTitle}>{section.title}</Text>
              </View>
              <Text style={styles.cardText}>{section.text}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1 },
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
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  titleWrap: { alignSelf: 'center', marginTop: 14 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.title,
    textAlign: 'center',
  },
  titleOutline: { position: 'absolute', color: colors.white },
  appName: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.navy,
    textAlign: 'center',
    marginTop: 10,
  },
  version: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.cardCream,
    borderWidth: 2,
    borderColor: CARD_BORDER,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.navy },
  cardText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.navy,
  },
});
