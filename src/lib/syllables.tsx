import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { readingFontFamily, type ReadingSettings, SLOW_SPEED } from '../app/reading-settings';
import { colors, fonts } from '../constants/theme';
import { getChosenChild } from './child';
import { pauseReading, speakWord, toSpokenText } from './speech';
import { supabase } from './supabase';

const { hyphenateSync } = require('hyphen/en-us') as {
  hyphenateSync: (text: string, options?: { hyphenChar?: string; minWordLength?: number }) => string;
};

const SOFT_HYPHEN = '­';

export const FIX_LIST: Record<string, string> = {
  elephant: 'el-e-phant',
  dinosaur: 'di-no-saur',
  umbrella: 'um-brel-la',
  computer: 'com-pu-ter',
  banana: 'ba-na-na',
  library: 'li-brar-y',
  vegetable: 'veg-e-ta-ble',
  caterpillar: 'cat-er-pil-lar',
  favorite: 'fa-vor-ite',
  chocolate: 'choc-o-late',
  february: 'feb-ru-ar-y',
  necessary: 'nec-es-sar-y',
  helicopter: 'hel-i-cop-ter',
};

const trimPunctuation = (word: string) =>
  word.replace(/^[^A-Za-z0-9]+/, '').replace(/[^A-Za-z0-9]+$/, '');

const trimSentencePunctuation = (word: string) =>
  word.replace(/^[.,!?:;"'“”‘’()[\]]+/, '').replace(/[.,!?:;"'“”‘’()[\]]+$/, '');

const splitPart = (part: string): string[] => {
  const fixed = FIX_LIST[part.toLowerCase()];
  if (fixed && fixed.replace(/-/g, '') === part.toLowerCase()) {
    const pieces: string[] = [];
    let start = 0;
    for (const piece of fixed.split('-')) {
      pieces.push(part.slice(start, start + piece.length));
      start += piece.length;
    }
    return pieces;
  }
  return hyphenateSync(part, { hyphenChar: SOFT_HYPHEN, minWordLength: 4 })
    .split(SOFT_HYPHEN)
    .filter((p) => p !== '');
};

export function splitSyllables(original: string): { word: string; parts: string[] } {
  if (/\d/.test(original)) {
    const item = trimSentencePunctuation(original) || original;
    return { word: item, parts: [item] };
  }
  const word = trimPunctuation(original) || original;
  if (/\d/.test(word) || !/[A-Za-z]/.test(word)) {
    return { word, parts: [word] };
  }
  const whole = FIX_LIST[word.toLowerCase()];
  if (whole) return { word, parts: splitPart(word) };

  const parts = word
    .split('-')
    .filter((p) => p !== '')
    .flatMap(splitPart);
  return { word, parts: parts.length > 0 ? parts : [word] };
}

export function cleanWord(original: string): string | null {
  const word = trimPunctuation(original).toLowerCase();
  if (word === '' || /\d/.test(word) || !/[a-z]/.test(word)) return null;
  if (word.length > 40) return null;
  return word;
}

export const TEST_WORDS: Record<string, string> = {
  because: 'be-cause',
  elephant: 'el-e-phant',
  dinosaur: 'di-no-saur',
  umbrella: 'um-brel-la',
  butterfly: 'but-ter-fly',
  beautiful: 'beau-ti-ful',
  different: 'dif-fer-ent',
  important: 'im-por-tant',
  animal: 'an-i-mal',
  family: 'fam-i-ly',
  computer: 'com-pu-ter',
  banana: 'ba-na-na',
  tomorrow: 'to-mor-row',
  yesterday: 'yes-ter-day',
  together: 'to-geth-er',
  remember: 're-mem-ber',
  birthday: 'birth-day',
  adventure: 'ad-ven-ture',
  library: 'li-brar-y',
  hospital: 'hos-pi-tal',
  vegetable: 'veg-e-ta-ble',
  caterpillar: 'cat-er-pil-lar',
  difficult: 'dif-fi-cult',
  interesting: 'in-ter-est-ing',
  favorite: 'fa-vor-ite',
  chocolate: 'choc-o-late',
  february: 'feb-ru-ar-y',
  necessary: 'nec-es-sar-y',
  kangaroo: 'kan-ga-roo',
  helicopter: 'hel-i-cop-ter',
};

export function checkSyllables() {
  const results = Object.entries(TEST_WORDS).map(([word, expected]) => {
    const got = splitSyllables(word).parts.join('-').toLowerCase();
    return { word, expected, got, correct: got === expected };
  });
  const correct = results.filter((r) => r.correct).length;
  return { results, correct, total: results.length };
}

const PART_COLORS = [colors.title, '#1E88D9', colors.doctorGreen, colors.orangeDark, '#8E5BD9'];
const CARD_BORDER = '#FFE08A';
const OVERLAY = 'rgba(11, 42, 74, 0.55)';
const MAX_PRACTICE = 10;
const PRACTICE_FULL =
  "You've added 10 words, that's the most for one practice! Finish this practice, then scan the page again to practise more.";
export const canPractise = (word: string) => {
  const clean = cleanWord(word);
  return clean !== null && /^[a-z]+$/.test(clean) && clean.length >= 4;
};

const SYMBOL_NAMES: Record<string, string> = {
  ',': 'comma',
  '.': 'full stop',
  '!': 'exclamation mark',
  '?': 'question mark',
  ':': 'colon',
  ';': 'semicolon',
  '@': 'at sign',
  '&': 'and sign',
  '#': 'hash',
  '%': 'percent',
  '+': 'plus',
  '=': 'equals',
  $: 'dollar',
  '/': 'slash',
  '-': 'dash',
  '"': 'quote',
  '×': 'times',
  '✕': 'times',
  '✖': 'times',
  '–': 'dash',
  '—': 'dash',
  '÷': 'divided by',
  '−': 'minus',
  '±': 'plus or minus',
  '^': 'to the power of',
  '√': 'square root',
  '<': 'less than',
  '>': 'greater than',
  '≤': 'less than or equal to',
  '≥': 'greater than or equal to',
  '≈': 'approximately equal to',
  π: 'pi',
  '°': 'degrees',
  '½': 'one half',
  '¼': 'one quarter',
  '¾': 'three quarters',
};

const plainForm = (ch: string) => {
  try {
    return ch.normalize('NFKC');
  } catch {
    return ch;
  }
};

const speechFor = (tapped: string, word: string) => {
  if (/[A-Za-z0-9]/.test(tapped)) return toSpokenText(word).spoken.replace(/\s+/g, ' ').trim();
  const names = [...tapped.trim()]
    .map((ch) => SYMBOL_NAMES[ch] ?? SYMBOL_NAMES[plainForm(ch)])
    .filter(Boolean);
  if (names.length > 0) return names.join(' ');
  const spoken = toSpokenText(tapped).spoken.replace(/\s+/g, ' ').trim();
  return /[A-Za-z]/.test(spoken) ? spoken : word;
};

function WordPopup({
  word,
  settings,
  onClose,
  practiceAdded,
  showPractice,
  practiceNote,
  onTogglePractice,
}: {
  word: string | null;
  settings: ReadingSettings;
  onClose: () => void;
  practiceAdded: boolean;
  showPractice: boolean;
  practiceNote: string;
  onTogglePractice: () => void;
}) {
  const split = word ? splitSyllables(word) : null;
  const count = split?.parts.length ?? 0;
  const symbolName = word && !/[A-Za-z0-9]/.test(word) ? speechFor(word, word) : '';

  const [voiceLoading, setVoiceLoading] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  const stopVoice = () => {
    stopVoiceRef.current?.();
    stopVoiceRef.current = null;
    setVoiceLoading(false);
  };

  const handleSpeak = () => {
    if (!split || !word) return;
    stopVoice();
    stopVoiceRef.current = speakWord(speechFor(word, split.word), {
      rate: SLOW_SPEED.rate,
      azureSpeed: SLOW_SPEED.azureSpeed,
      playbackRate: SLOW_SPEED.playback,
      onLoading: setVoiceLoading,
    });
  };

  const handleClose = () => {
    stopVoice();
    onClose();
  };

  useEffect(() => () => stopVoice(), [word]);

  return (
    <Modal visible={split !== null} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={popupStyles.overlay}>
        <View style={popupStyles.card}>
          {split && (
            <>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.3}
                maxFontSizeMultiplier={1.5}
                style={[
                  popupStyles.word,
                  {
                    fontFamily: readingFontFamily(settings.font),
                    fontSize: settings.textSize * 2,
                    letterSpacing: settings.letterSpacing,
                  },
                ]}
              >
                {split.parts.map((part, i) => (
                  <Text key={i}>
                    {i > 0 && <Text style={popupStyles.dot}>{' · '}</Text>}
                    <Text style={{ color: PART_COLORS[i % PART_COLORS.length] }}>{part}</Text>
                  </Text>
                ))}
              </Text>

              <Text style={popupStyles.count}>
                {symbolName !== '' ? symbolName : count === 1 ? '1 part' : `${count} parts`}
              </Text>

              <View style={popupStyles.buttonRow}>
                <Pressable
                  style={({ pressed }) => [popupStyles.speak, pressed && popupStyles.pressed]}
                  onPress={handleSpeak}
                  accessibilityLabel="Say the word"
                >
                  {voiceLoading ? (
                    <ActivityIndicator color={colors.brown} />
                  ) : (
                    <Ionicons name="volume-high" size={30} color={colors.brown} />
                  )}
                </Pressable>

                {showPractice && (
                  <Pressable
                    style={({ pressed }) => [
                      popupStyles.practice,
                      practiceAdded && popupStyles.practiceAdded,
                      pressed && popupStyles.pressed,
                    ]}
                    onPress={onTogglePractice}
                  >
                    <Ionicons
                      name={practiceAdded ? 'checkmark-circle' : 'add-circle'}
                      size={22}
                      color={practiceAdded ? colors.doctorGreen : colors.navy}
                    />
                    <Text numberOfLines={1} adjustsFontSizeToFit style={popupStyles.practiceText}>
                      {practiceAdded ? 'Added' : 'Add to practice'}
                    </Text>
                  </Pressable>
                )}
              </View>

              {voiceLoading && <Text style={popupStyles.loadingText}>Getting the voice ready…</Text>}
              {practiceNote !== '' && <Text style={popupStyles.note}>{practiceNote}</Text>}

              <Pressable
                style={({ pressed }) => [popupStyles.button, pressed && popupStyles.pressed]}
                onPress={handleClose}
              >
                <Text style={popupStyles.buttonText}>CLOSE</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function sentenceAt(text: string, wordNumber: number, clean: string): string | null {
  let count = -1;
  let start = -1;
  let end = -1;
  for (const match of text.matchAll(/\S+/g)) {
    count += 1;
    if (count === wordNumber) {
      start = match.index ?? 0;
      end = start + match[0].length;
      break;
    }
  }
  if (start < 0) return null;

  let from = start;
  while (from > 0 && !/[.!?\n]/.test(text[from - 1])) from -= 1;

  let to = start;
  while (to < text.length && !/[.!?\n]/.test(text[to])) to += 1;
  while (to < text.length && /[.!?"”'’)\]]/.test(text[to])) to += 1;
  if (to < end) to = end;

  const sentence = text.slice(from, to).trim();
  if (sentence === '' || sentence.length > 500) return null;

  const sentenceWords = sentence.split(/\s+/).map(cleanWord);
  return sentenceWords.includes(clean) ? sentence : null;
}

export function useWordBreakdown(settings: ReadingSettings, text?: string) {
  const [tapped, setTapped] = useState<string | null>(null);
  const savedThisVisit = useRef(new Set<string>());
  const tappedThisVisit = useRef<string[]>([]);
  const [practice, setPractice] = useState<string[]>([]);
  const [practiceNote, setPracticeNote] = useState('');

  const togglePractice = () => {
    if (!tapped || !canPractise(tapped)) return;
    const clean = cleanWord(tapped) as string;
    if (practice.includes(clean)) {
      setPractice(practice.filter((w) => w !== clean));
      setPracticeNote('');
      return;
    }
    if (practice.length >= MAX_PRACTICE) {
      setPracticeNote(PRACTICE_FULL);
      return;
    }
    setPractice([...practice, clean]);
  };

  const saveWord = async (clean: string, sentence: string | null) => {
    try {
      const childId = await getChosenChild();
      if (!childId) return;
      const { error } = await supabase.rpc('record_difficult_word', {
        p_child_id: childId,
        p_word: clean,
      });
      if (error) {
        savedThisVisit.current.delete(clean);
        return;
      }
      if (sentence) {
        await supabase.rpc('save_word_sentence', {
          p_child_id: childId,
          p_word: clean,
          p_sentence: sentence,
        });
      }
    } catch {
      savedThisVisit.current.delete(clean);
    }
  };

  const onWordPress = (word: string, index?: number) => {
    pauseReading();
    setTapped(word);
    setPracticeNote('');
    const clean = cleanWord(word);
    if (clean && !tappedThisVisit.current.includes(clean)) {
      tappedThisVisit.current.push(clean);
    }
    if (!clean || savedThisVisit.current.has(clean)) return;
    savedThisVisit.current.add(clean);
    const sentence = text && index !== undefined ? sentenceAt(text, index, clean) : null;
    saveWord(clean, sentence);
  };

  const tappedClean = tapped ? cleanWord(tapped) : null;
  const popup = (
    <WordPopup
      word={tapped}
      settings={settings}
      onClose={() => {
        setTapped(null);
        setPracticeNote('');
      }}
      showPractice={tapped !== null && canPractise(tapped)}
      practiceAdded={tappedClean !== null && practice.includes(tappedClean)}
      practiceNote={practiceNote}
      onTogglePractice={togglePractice}
    />
  );

  const getTappedWords = () => [...tappedThisVisit.current];
  const getPracticeWords = () => [...practice];

  return { onWordPress, popup, getTappedWords, getPracticeWords };
}

const popupStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: OVERLAY,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    backgroundColor: colors.cardCream,
    borderWidth: 3,
    borderColor: CARD_BORDER,
    borderRadius: 28,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  word: {
    alignSelf: 'stretch',
    textAlign: 'center',
    color: colors.navy,
  },
  dot: { color: colors.muted },
  count: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: colors.navy,
    marginTop: 14,
  },
  buttonRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  speak: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFC933',
    borderWidth: 2,
    borderColor: colors.yellow,
    borderBottomWidth: 5,
    borderBottomColor: colors.orangeDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 56,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.parentIconBg,
    borderWidth: 2,
    borderColor: colors.yellow,
  },
  practiceAdded: { backgroundColor: '#E3F7EC', borderColor: colors.doctorGreen },
  practiceText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.navy },
  note: {
    alignSelf: 'stretch',
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 20,
    color: colors.navy,
    textAlign: 'center',
    backgroundColor: colors.parentIconBg,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 12,
    overflow: 'hidden',
  },
  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 32,
    backgroundColor: colors.orange,
    borderBottomWidth: 6,
    borderBottomColor: colors.orangeDark,
    marginTop: 16,
  },
  loadingText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.muted,
    marginTop: 10,
  },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: 1,
    color: colors.brown,
  },
});
