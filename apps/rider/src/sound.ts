import { useEffect } from 'react';
import { Platform, Vibration } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

/** Momu's own offer chime (doc 03 R-OFFER-01: its own sound, different from other apps). */
const OFFER_SOUND = require('../assets/offer.wav');
const BUZZ = [0, 500, 300, 500, 1200];

void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);

/** Plays the chime and buzzes again and again while `on` (an offer is on the screen). */
export function useOfferAlert(on: boolean) {
  const player = useAudioPlayer(OFFER_SOUND);
  useEffect(() => {
    if (!on) return;
    player.loop = true;
    void player.seekTo(0).catch(() => undefined);
    player.play();
    if (Platform.OS !== 'web') Vibration.vibrate(BUZZ, true);
    return () => {
      player.pause();
      Vibration.cancel();
    };
  }, [on, player]);
}

/** Setup screen: "Test the offer sound" plays the chime once. */
export function useOfferSoundTest() {
  const player = useAudioPlayer(OFFER_SOUND);
  return () => {
    player.loop = false;
    void player.seekTo(0).catch(() => undefined);
    player.play();
    if (Platform.OS !== 'web') Vibration.vibrate(BUZZ.slice(0, 4));
  };
}
