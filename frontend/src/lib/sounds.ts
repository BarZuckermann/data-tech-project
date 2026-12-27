import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Short sounds for the app's messages. The choices stay on the device: `all` is the switch in
// "My account", `chat` is the speaker button in the assistant and only affects its sounds.

const FILES = {
  /** An item was added. */
  click: require('../../assets/sounds/click.wav'),
  /** A warranty ends soon. */
  alert: require('../../assets/sounds/alert.wav'),
  /** A chat message was sent. */
  send: require('../../assets/sounds/send.wav'),
  /** The assistant answered. */
  reply: require('../../assets/sounds/reply.wav'),
} as const;
export type Sound = keyof typeof FILES;

const CHAT_SOUNDS: Sound[] = ['send', 'reply'];
const KEY = 'coveredai.sounds.v1';

export type SoundSettings = { all: boolean; chat: boolean };
let settings: SoundSettings = { all: true, chat: true };
const listeners = new Set<() => void>();

function update(next: SoundSettings) {
  settings = next;
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (!saved) return;
    const v = JSON.parse(saved) as Partial<SoundSettings>;
    update({ all: v.all !== false, chat: v.chat !== false });
  })
  .catch(() => {});

export function setSounds(change: Partial<SoundSettings>) {
  update({ ...settings, ...change });
  AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
}

export function useSounds(): SoundSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => settings,
    () => settings,
  );
}

const players: Partial<Record<Sound, AudioPlayer>> = {};

/** Loads the sounds so the first one is not late. Follows the phone's silent switch. */
export function prepareSounds() {
  try {
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    for (const name of Object.keys(FILES) as Sound[]) players[name] ??= createAudioPlayer(FILES[name]);
  } catch {
    // No audio on this device: the app works without it.
  }
}

/** Plays a sound if it is turned on. Browsers block sounds until the user first taps the page. */
export function playSound(name: Sound) {
  if (!settings.all || (CHAT_SOUNDS.includes(name) && !settings.chat)) return;
  try {
    const player = (players[name] ??= createAudioPlayer(FILES[name]));
    void Promise.resolve(player.seekTo(0)).catch(() => {});
    player.play();
  } catch {
    // Never let a sound break the action it belongs to.
  }
}
