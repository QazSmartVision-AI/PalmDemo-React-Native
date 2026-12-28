import React from 'react';
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';

export const C = {
  brandPrimary: '#0A2A5C',
  brandBright: '#2F74E0',
  brandAccent: '#A9D0F5',
  primary: '#1F5FC9',
  live: '#1B7F3B',
  spoof: '#BA1A1A',
  unknown: '#E39B00',
  neutral: '#8A9397',
  ink: '#191C20',
  mute: '#44474E',
  card: '#FFFFFF',
  bg: '#F6F8FE',
  chip: '#E0E2EC',
  cameraLive: '#6DD58C',
  panel: 'rgba(16,20,24,0.85)',
};

const AVATAR_COLORS = ['#1F5FC9', '#00796B', '#2E7D32', '#8E24AA', '#C2185B', '#D84315', '#5D4037', '#455A64'];

/**
 * The round pictures that stand for people: the name's initial on a color, or a hand on gray
 * for a palm that matches nobody. A palm crop is biometric data, so none is shown or stored.
 */
export function Avatar({ name, size = 96 }: { name?: string; size?: number }) {
  const clean = name?.trim();
  // The same string hash as the Android demo, so a name gets the same color there.
  let hash = 0;
  for (const ch of (clean ?? '').toLowerCase()) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
  const n = AVATAR_COLORS.length;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: clean === undefined ? C.neutral : AVATAR_COLORS[((hash % n) + n) % n],
      }}
    >
      <Text style={{ color: '#fff', fontSize: size * 0.46, fontWeight: '700' }}>
        {clean === undefined ? '✋' : clean ? String.fromCodePoint(clean.codePointAt(0)!).toUpperCase() : '?'}
      </Text>
    </View>
  );
}

export function Button({ label, onPress, outline, disabled, style }: {
  label: string; onPress: () => void; outline?: boolean; disabled?: boolean; style?: object;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={disabled ? undefined : onPress}
      activeOpacity={0.8}
      style={[outline ? s.btnOutline : s.btn, disabled && { opacity: 0.4 }, style]}
    >
      <Text style={outline ? s.btnOutlineText : s.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

export const people = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`;

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : `Something went wrong: ${String(error)}`;

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12, elevation: 1 },
  btn: { backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnOutline: { borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnOutlineText: { color: C.primary, fontWeight: '600' },
  text: { color: C.ink, textAlign: 'center' },
});
