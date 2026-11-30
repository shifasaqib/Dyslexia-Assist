import { FunctionsHttpError } from '@supabase/supabase-js';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { supabase } from './supabase';

const ENGINE: 'azure' | 'device' =
  process.env.EXPO_PUBLIC_TTS_ENGINE === 'azure' ? 'azure' : 'device';

const AZURE_WAIT_MS = 20000;
const BACKUP_NOTE = 'Using phone voice.';

export type SpeechStatus = 'idle' | 'loading' | 'playing' | 'paused';

type ReadingCallbacks = {
  onStatus: (status: SpeechStatus) => void;
  onError?: (message?: string) => void;
  onWord?: (charIndex: number | null) => void;
  onNotice?: (message: string) => void;
};

let status: SpeechStatus = 'idle';
let rate = 1.0;
let speedLevel = 1;
let playback = 1;
let callbacks: ReadingCallbacks | null = null;
let session = 0;

const setStatus = (next: SpeechStatus) => {
  status = next;
  callbacks?.onStatus(next);
};

const SYMBOL_WORDS: Record<string, string> = {
  '@': 'at',
  '&': 'and',
  '#': 'hash',
  '%': 'percent',
  '+': 'plus',
  '=': 'equals',
  $: 'dollar',
  '/': 'slash',
  '×': 'times',
  '✕': 'times',
  '✖': 'times',
  '÷': 'divided by',
  '−': 'minus',
  '±': 'plus or minus',
  '^': 'to the power of',
  '√': 'square root of',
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
let spokenMap: number[] = [];

const isSpace = (ch: string | undefined) => ch !== undefined && /\s/.test(ch);

const charBefore = (text: string, i: number) => {
  let j = i - 1;
  while (j >= 0 && isSpace(text[j])) j -= 1;
  return j >= 0 ? text[j] : '';
};
const charAfter = (text: string, i: number) => {
  let j = i + 1;
  while (j < text.length && isSpace(text[j])) j += 1;
  return j < text.length ? text[j] : '';
};
const isDigit = (ch: string) => /\d/.test(ch);

const DASHES = '-–—‒‑';

const mathsWordAt = (text: string, i: number): string | null => {
  const ch = text[i];
  const betweenNumbers = isDigit(charBefore(text, i)) && isDigit(charAfter(text, i));
  const spacedNumbers = isSpace(text[i - 1]) && isSpace(text[i + 1]) && betweenNumbers;
  if (DASHES.includes(ch)) {
    if (spacedNumbers) return 'minus';
    if ((i === 0 || isSpace(text[i - 1]) || text[i - 1] === '(') && isDigit(text[i + 1] ?? '')) {
      return 'minus';
    }
  }
  if ((ch === '*' || ch === '·' || ch === '⋅') && betweenNumbers) return 'times';
  if ((ch === 'x' || ch === 'X') && spacedNumbers) return 'times';
  return null;
};

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const underThousand = (n: number): string => {
  const words: string[] = [];
  if (n >= 100) {
    words.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    words.push(TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    words.push(ONES[n]);
  }
  return words.join(' ');
};

export function numberToWords(number: string): string {
  const [whole, decimals] = number.replace(/,/g, '').split('.');
  let n = Number(whole);
  if (!Number.isFinite(n) || whole.length > 12) return number;
  const parts: string[] = [];
  for (const [size, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']] as const) {
    if (n >= size) {
      parts.push(`${underThousand(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n > 0 || parts.length === 0) parts.push(n === 0 ? 'zero' : underThousand(n));
  let result = parts.join(' ');
  if (decimals) result += ' point ' + [...decimals].map((d) => ONES[Number(d)]).join(' ');
  return result;
}

const plainForm = (ch: string) => {
  try {
    return ch.normalize('NFKC');
  } catch {
    return ch;
  }
};


export function toSpokenText(text: string): { spoken: string; map: number[] } {
  let spoken = '';
  const map: number[] = [];
  const add = (piece: string, from: number) => {
    for (let k = 0; k < piece.length; k++) {
      spoken += piece[k];
      map.push(from);
    }
  };

  let i = 0;
  while (i < text.length) {
    const ch = String.fromCodePoint(text.codePointAt(i) ?? 0);
    const next = i + ch.length;

    if (ch === '$') {
      const money = /^\d+(,\d{3})*(\.\d+)?/.exec(text.slice(next));
      if (money) {
        add(` dollar ${numberToWords(money[0])} `, i);
        i = next + money[0].length;
        continue;
      }
    }

    if ((ch === 'V' || ch === 'v') && (i === 0 || isSpace(text[i - 1]) || text[i - 1] === '(')) {
      if (isDigit(text[next] ?? '')) {
        add(' square root of ', i);
        i = next;
        continue;
      }
    }

    const word = SYMBOL_WORDS[ch] ?? SYMBOL_WORDS[plainForm(ch)] ?? mathsWordAt(text, i);
    add(word ? ` ${word} ` : ch, i);
    i = next;
  }
  return { spoken, map };
}

const reportWord = (charIndex: number | null) =>
  callbacks?.onWord?.(charIndex === null ? null : (spokenMap[charIndex] ?? charIndex));

const applyPlayback = (audio: AudioPlayer, value: number) => {
  if (value === 1) return;
  try {
    audio.setPlaybackRate(value, 'high');
  } catch (e) {
    console.log('Playback speed not set:', e);
  }
};

type Sentence = { text: string; start: number };

const MAX_PIECE = 1000;

const splitSentences = (text: string): Sentence[] => {
  const result: Sentence[] = [];
  const pattern = /[^.!?\n]+[.!?]*/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const raw = match[0];
    const lead = raw.length - raw.trimStart().length;
    let piece = raw.trim();
    let start = match.index + lead;

    while (piece.length > MAX_PIECE) {
      const cut = piece.lastIndexOf(' ', MAX_PIECE);
      const end = cut > 0 ? cut : MAX_PIECE;
      result.push({ text: piece.slice(0, end), start });
      const rest = piece.slice(end);
      const restLead = rest.length - rest.trimStart().length;
      start += end + restLead;
      piece = rest.trim();
    }
    if (piece !== '') result.push({ text: piece, start });
  }
  return result;
};

let sentences: Sentence[] = [];
let index = 0;
let startOffset = 0;
let currentWordOffset = 0;

const resetPlace = () => {
  index = 0;
  startOffset = 0;
  currentWordOffset = 0;
};

const CHARS_PER_SECOND = 14;
let guessTimer: ReturnType<typeof setTimeout> | null = null;

const stopGuessing = () => {
  if (guessTimer) clearTimeout(guessTimer);
  guessTimer = null;
};

const startGuessing = (mySession: number, sentence: Sentence, offset: number) => {
  stopGuessing();
  const piece = sentence.text.slice(offset);
  const words = [...piece.matchAll(/\S+/g)];
  let i = 0;

  const next = () => {
    if (mySession !== session || i >= words.length) return;
    const word = words[i];
    currentWordOffset = offset + (word.index ?? 0);
    reportWord(sentence.start + currentWordOffset);
    i += 1;
    const seconds = (word[0].length + 1) / (CHARS_PER_SECOND * rate);
    guessTimer = setTimeout(next, seconds * 1000);
  };
  next();
};

const speakCurrent = () => {
  const mySession = session;
  const sentence = sentences[index];

  if (!sentence) {
    finishReading();
    return;
  }

  const offset = startOffset;
  currentWordOffset = offset;
  const piece = sentence.text.slice(offset);
  let gotWordSignal = false;

  reportWord(sentence.start + offset);

  const onBoundary = (event: { charIndex: number }) => {
    if (mySession !== session) return;
    gotWordSignal = true;
    stopGuessing();
    currentWordOffset = offset + event.charIndex;
    reportWord(sentence.start + currentWordOffset);
  };

  Speech.speak(piece, {
    rate,
    onBoundary: onBoundary as Speech.SpeechOptions['onBoundary'],
    onStart: () => {
      if (mySession !== session) return;
      guessTimer = setTimeout(() => {
        if (mySession === session && !gotWordSignal) startGuessing(mySession, sentence, offset);
      }, 400);
    },
    onDone: () => {
      if (mySession !== session || status !== 'playing') return;
      stopGuessing();
      index += 1;
      startOffset = 0;
      speakCurrent();
    },
    onError: () => {
      if (mySession !== session) return;
      failReading();
    },
  });
};

const deviceStart = (text: string) => {
  sentences = splitSentences(text);
  resetPlace();
  if (sentences.length === 0) return;
  setStatus('playing');
  speakCurrent();
};

const devicePause = () => {
  session += 1;
  stopGuessing();
  startOffset = currentWordOffset;
  setStatus('paused');
  Speech.stop();
};

const deviceResume = () => {
  session += 1;
  setStatus('playing');
  speakCurrent();
};

const deviceStop = () => {
  stopGuessing();
  resetPlace();
  Speech.stop();
};

const NOT_ANSWERING = 'The reading voice is not answering. Please try again.';

type AzureWord = { word: string; startMs: number };
type TimedWord = { charIndex: number; startMs: number };

let player: AudioPlayer | null = null;
let timedWords: TimedWord[] = [];
let tickTimer: ReturnType<typeof setInterval> | null = null;
let lastShown = -1;
let audioModeReady = false;

const placeWords = (text: string, words: AzureWord[]): TimedWord[] => {
  const lower = text.toLowerCase();
  const placed: TimedWord[] = [];
  let cursor = 0;

  for (const w of words) {
    const word = (w.word ?? '').trim().toLowerCase();
    if (word === '') continue;

    let at = lower.indexOf(word, cursor);
    while (at > 0 && /[a-z0-9]/.test(lower[at - 1])) {
      at = lower.indexOf(word, at + 1);
    }
    if (at === -1 || at - cursor > 200) continue;

    placed.push({ charIndex: at, startMs: w.startMs });
    cursor = at + word.length;
  }
  return placed;
};

const stopTicking = () => {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = null;
};

const startTicking = (mySession: number) => {
  stopTicking();
  tickTimer = setInterval(() => {
    if (mySession !== session || !player) return;
    const nowMs = player.currentTime * 1000;
    let i = Math.max(lastShown, 0);
    while (i + 1 < timedWords.length && timedWords[i + 1].startMs <= nowMs) i += 1;
    if (timedWords.length > 0 && timedWords[i].startMs <= nowMs && i !== lastShown) {
      lastShown = i;
      reportWord(timedWords[i].charIndex);
    }
  }, 100);
};

const removePlayer = () => {
  stopTicking();
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
    }
  }
  player = null;
  timedWords = [];
  lastShown = -1;
};

const serverMessage = async (error: unknown) => {
  if (error instanceof FunctionsHttpError) {
    try {
      const details = await error.context.json();
      if (typeof details?.error === 'string') return details.error as string;
    } catch {
    }
  }
  return NOT_ANSWERING;
};

const useBackupVoice = (text: string, reason: string) => {
  console.log('Azure voice not used:', reason);
  removePlayer();
  callbacks?.onNotice?.(BACKUP_NOTE);
  deviceStart(text);
};

const askServer = (text: string) =>
  Promise.race([
    supabase.functions.invoke('tts', { body: { text, speed: speedLevel } }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Azure took too long')), AZURE_WAIT_MS)
    ),
  ]);

const azureStart = async (text: string) => {
  const mySession = session;
  setStatus('loading');

  try {
    if (!audioModeReady) {
      await setAudioModeAsync({ playsInSilentMode: true });
      audioModeReady = true;
    }

    const { data, error } = await askServer(text);
    if (mySession !== session) return;

    if (error) {
      useBackupVoice(text, await serverMessage(error));
      return;
    }
    if (typeof data?.audioUrl !== 'string') {
      useBackupVoice(text, 'no audio link came back');
      return;
    }

    timedWords = placeWords(text, Array.isArray(data.words) ? data.words : []);
    lastShown = -1;

    player = createAudioPlayer({ uri: data.audioUrl }, { updateInterval: 100 });
    player.addListener('playbackStatusUpdate', (playback) => {
      if (mySession !== session) return;
      if (playback.didJustFinish) finishReading();
    });
    player.play();
    applyPlayback(player, playback);
    setStatus('playing');
    startTicking(mySession);
  } catch (e) {
    if (mySession === session) useBackupVoice(text, String(e));
  }
};

const azurePause = () => {
  stopTicking();
  player?.pause();
  setStatus('paused');
};

const azureResume = () => {
  if (!player) return;
  player.play();
  applyPlayback(player, playback);
  setStatus('playing');
  startTicking(session);
};

const finishReading = () => {
  session += 1;
  stopGuessing();
  resetPlace();
  removePlayer();
  reportWord(null);
  setStatus('idle');
};

const failReading = (message?: string) => {
  finishReading();
  callbacks?.onError?.(message);
};

export function startReading(
  text: string,
  readingCallbacks: ReadingCallbacks,
  options?: { rate?: number; speed?: 0 | 1 | 2; playbackRate?: number }
) {
  stopReading();
  callbacks = readingCallbacks;
  rate = options?.rate ?? 1.0;
  speedLevel = options?.speed ?? 1;
  playback = options?.playbackRate ?? 1;
  session += 1;

  const { spoken, map } = toSpokenText(text);
  spokenMap = map;

  if (ENGINE === 'azure') {
    azureStart(spoken);
  } else {
    deviceStart(spoken);
  }
}

export function pauseReading() {
  if (status !== 'playing') return;
  if (player) {
    azurePause();
  } else {
    devicePause();
  }
}

export function resumeReading() {
  if (status !== 'paused') return;
  if (player) {
    azureResume();
  } else {
    deviceResume();
  }
}

export function stopReading() {
  session += 1;
  deviceStop();
  removePlayer();
  const wasActive = status !== 'idle';
  status = 'idle';
  if (wasActive) {
    reportWord(null);
    callbacks?.onStatus('idle');
  }
}

const WORD_AZURE_WAIT_MS = 3000;
let wordTry = 0;
let wordPlayer: AudioPlayer | null = null;
let wordOnPhone = false;

const stopWordVoice = () => {
  if (wordPlayer) {
    try {
      wordPlayer.pause();
      wordPlayer.remove();
    } catch {
    }
    wordPlayer = null;
  }
  if (wordOnPhone) {
    wordOnPhone = false;
    Speech.stop();
  }
};

export function speakWord(
  word: string,
  options: {
    rate: number;
    azureSpeed?: 0 | 1 | 2;
    playbackRate?: number;
    onLoading?: (loading: boolean) => void;
  }
): () => void {
  stopWordVoice();
  wordTry += 1;
  const myTry = wordTry;

  const loading = (value: boolean) => {
    try {
      options.onLoading?.(value);
    } catch {
    }
  };

  const phoneVoice = () => {
    if (myTry !== wordTry) return;
    loading(false);
    try {
      wordOnPhone = true;
      Speech.speak(word, {
        rate: options.rate,
        onDone: () => {
          if (myTry === wordTry) wordOnPhone = false;
        },
        onError: () => {
          if (myTry === wordTry) wordOnPhone = false;
        },
      });
    } catch (e) {
      wordOnPhone = false;
      console.log('Word voice failed:', e);
    }
  };

  const stop = () => {
    if (myTry !== wordTry) return;
    wordTry += 1;
    loading(false);
    stopWordVoice();
  };

  if (ENGINE !== 'azure') {
    phoneVoice();
    return stop;
  }

  loading(true);
  (async () => {
    try {
      if (!audioModeReady) {
        await setAudioModeAsync({ playsInSilentMode: true });
        audioModeReady = true;
      }

      const { data, error } = await Promise.race([
        supabase.functions.invoke('tts', { body: { text: word, speed: options.azureSpeed ?? 0 } }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Azure took too long')), WORD_AZURE_WAIT_MS)
        ),
      ]);
      if (myTry !== wordTry) return;

      if (error || typeof data?.audioUrl !== 'string') {
        phoneVoice();
        return;
      }

      loading(false);
      const player = createAudioPlayer({ uri: data.audioUrl });
      wordPlayer = player;
      player.addListener('playbackStatusUpdate', (playback) => {
        if (playback.didJustFinish && wordPlayer === player) stopWordVoice();
      });
      player.play();
      applyPlayback(player, options.playbackRate ?? 1);
    } catch (e) {
      console.log('Azure word voice not used:', String(e));
      phoneVoice();
    }
  })();

  return stop;
}
