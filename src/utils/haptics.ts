export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'selection';

let hapticsActive = true;

export function setHapticsEnabled(enabled: boolean) {
  hapticsActive = enabled;
}

export function triggerHaptic(kind: HapticKind = 'light') {
  if (!hapticsActive || typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    return;
  }
  try {
    switch (kind) {
      case 'selection':
        navigator.vibrate(6);
        break;
      case 'light':
        navigator.vibrate(10);
        break;
      case 'medium':
        navigator.vibrate(18);
        break;
      case 'heavy':
        navigator.vibrate(28);
        break;
      case 'success':
        navigator.vibrate([10, 28, 16]);
        break;
    }
  } catch {
    // Ignore vibration errors when browser suppresses without recent gesture
  }
}
