import * as SecureStore from 'expo-secure-store';

const RABBIT = require('../../assets/images/rabbit.png');
const FISH = require('../../assets/images/fish.png');
const MONKEY = require('../../assets/images/monkey.png');
const PENGUIN = require('../../assets/images/penguin.png');

export type AvatarKey = 'rabbit' | 'fish' | 'monkey' | 'penguin';

export const AVATARS: { key: AvatarKey; label: string; image: number; circle: string }[] = [
  { key: 'rabbit', label: 'Rabbit', image: RABBIT, circle: '#F9D3DC' },
  { key: 'fish', label: 'Fish', image: FISH, circle: '#CDEBFA' },
  { key: 'monkey', label: 'Monkey', image: MONKEY, circle: '#F5E6A8' },
  { key: 'penguin', label: 'Penguin', image: PENGUIN, circle: '#C9F2DF' },
];

export function avatarFor(key?: string | null) {
  return AVATARS.find((a) => a.key === key) ?? AVATARS[2];
}

export type Child = { id: string; name: string; age: number | null; avatar: string | null };

export const NAME_RULE = /^[A-Za-z][A-Za-z .'-]*$/;
export const cleanName = (text: string) => text.trim().replace(/\s+/g, ' ');

export const MIN_AGE = 3;
export const MAX_AGE = 18;

const CHOSEN_KEY = 'chosen_child_id';
let chosenChildId: string | null = null;

export async function saveChosenChild(id: string) {
  chosenChildId = id;
  await SecureStore.setItemAsync(CHOSEN_KEY, id);
}

export async function getChosenChild() {
  if (chosenChildId) return chosenChildId;
  chosenChildId = await SecureStore.getItemAsync(CHOSEN_KEY);
  return chosenChildId;
}

export async function clearChosenChild() {
  chosenChildId = null;
  await SecureStore.deleteItemAsync(CHOSEN_KEY);
}
