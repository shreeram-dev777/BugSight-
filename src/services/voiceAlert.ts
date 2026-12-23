export type VoiceSpeakOutcome = 'spoken' | 'muted' | 'unsupported';

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors in restricted webviews
  }
}

export function speakAlert(text: string, isMuted: boolean): VoiceSpeakOutcome {
  if (isMuted) {
    return 'muted';
  }
  if (!isSpeechSynthesisSupported()) {
    return 'unsupported';
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.03;
    utterance.pitch = 1.0;
    utterance.volume = 0.9;
    window.speechSynthesis.speak(utterance);
    return 'spoken';
  } catch {
    return 'unsupported';
  }
}
