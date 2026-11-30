import { cleanWord } from './syllables';

export const QUESTION_COUNT = 5;
const BLANK = '_____';
const MIN_WORD_LENGTH = 4;

const EASY_WORDS = new Set([
  'about', 'after', 'again', 'also', 'because', 'been', 'before', 'came', 'come', 'could',
  'does', 'down', 'each', 'even', 'every', 'from', 'gave', 'give', 'goes', 'going', 'good',
  'have', 'here', 'into', 'just', 'know', 'like', 'look', 'made', 'make', 'many', 'more',
  'most', 'much', 'must', 'only', 'other', 'over', 'said', 'same', 'should', 'some', 'such',
  'take', 'than', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'thing', 'this',
  'those', 'very', 'want', 'were', 'what', 'when', 'where', 'which', 'while', 'will', 'with',
  'would', 'your', 'yours',
]);

export type Question = {
  word: string;
  sentence: string;
  before: string;
  after: string;
  options: string[];
};

export type Score = {
  correct: number;
  total: number;
  percent: number;
  wrongQuestions: Question[];
};

const shuffle = <T,>(list: T[]): T[] => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const pageSentences = (text: string) =>
  (text.match(/[^.!?\n]+[.!?]*["”'’)\]]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s !== '');

const wordsOf = (sentence: string) =>
  sentence
    .split(/\s+/)
    .map(cleanWord)
    .filter((w): w is string => w !== null);

const usableWord = (w: string) =>
  w.length >= MIN_WORD_LENGTH && !EASY_WORDS.has(w) && /^[a-z][a-z'-]*$/.test(w);

const makeBlank = (sentence: string, word: string) => {
  for (const match of sentence.matchAll(/\S+/g)) {
    const token = match[0];
    if (cleanWord(token) !== word) continue;

    const parts = token.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9]*)$/);
    const prefix = parts?.[1] ?? '';
    const suffix = parts?.[3] ?? '';
    const start = match.index ?? 0;
    return {
      before: sentence.slice(0, start) + prefix,
      after: suffix + sentence.slice(start + token.length),
    };
  }
  return null;
};

const pickWrongOptions = (word: string, sentence: string, pageWords: string[]): string[] => {
  const inSentence = new Set(wordsOf(sentence));
  const candidates = pageWords.filter((w) => w !== word && !inSentence.has(w));
  const sorted = shuffle(candidates).sort(
    (a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length)
  );
  return shuffle(sorted.slice(0, 4)).slice(0, 2);
};

export function makePageQuestions(pageText: string): Question[] {
  const sentences = pageSentences(pageText);

  const pageWords = [...new Set(sentences.flatMap(wordsOf).filter(usableWord))];

  const pairs = shuffle(
    sentences.flatMap((sentence) =>
      [...new Set(wordsOf(sentence).filter(usableWord))].map((word) => ({ word, sentence }))
    )
  );
  const ordered = [
    ...pairs.filter((p, i) => pairs.findIndex((q) => q.sentence === p.sentence) === i),
    ...pairs,
  ];

  const questions: Question[] = [];
  const usedWords = new Set<string>();
  for (const { word, sentence } of ordered) {
    if (questions.length >= QUESTION_COUNT) break;
    if (usedWords.has(word)) continue;

    const blank = makeBlank(sentence, word);
    const wrong = pickWrongOptions(word, sentence, pageWords);
    if (!blank || wrong.length < 2) continue;

    usedWords.add(word);
    questions.push({
      word,
      sentence,
      before: blank.before,
      after: blank.after,
      options: shuffle([word, ...wrong]),
    });
  }
  return questions;
}

export const questionText = (q: Question) => `${q.before}${BLANK}${q.after}`;

export function scoreAnswers(questions: Question[], answers: (string | null)[]): Score {
  let correct = 0;
  const wrongQuestions: Question[] = [];
  questions.forEach((q, i) => {
    if (answers[i] === q.word) correct += 1;
    else wrongQuestions.push(q);
  });
  const total = questions.length;
  return {
    correct,
    total,
    percent: total > 0 ? Math.round((correct / total) * 100) : 0,
    wrongQuestions,
  };
}
