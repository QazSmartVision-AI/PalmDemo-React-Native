import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PalmCamera, releaseFrame, requestCameraPermission, type Frame } from 'react-native-qsvpalm';
import type { Zone } from './gate';
import { getSdk } from './sdk';
import { Button, C, errorText } from './ui';

/** The palm box on the camera screen, for the frame it was found in. */
export interface Box {
  frame: Frame;
  color: string;
  label?: string;
}

/**
 * Full-screen camera. onFrame gets one frame at a time; the next waits for releaseFrame(), which
 * this screen calls when onFrame returns, unless it returns true to hold the camera.
 */
export function CameraScreen({ title, guide, box, timing, goBack, onSwitch, onFrame, children }: {
  title: string;
  guide?: Zone['guide'];
  box?: Box;
  timing: string;
  goBack: () => void;
  onSwitch: () => void;
  onFrame: (frame: Frame) => Promise<boolean | void>;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [front, setFront] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    (async () => {
      await getSdk();
      if (!(await requestCameraPermission())) throw new Error('Camera permission is needed.');
      if (mounted.current) setReady(true);
    })().catch((e) => setError(errorText(e)));
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => {
      mounted.current = false;
      subscription.remove();
      releaseFrame();
    };
  }, []);

  const handle = useCallback(
    async (frame: Frame) => {
      let hold: boolean | void = false;
      try {
        hold = await onFrame(frame);
      } catch (e) {
        // A frame released under us (camera switch) is not worth showing.
        console.warn(errorText(e));
      }
      if (!hold) releaseFrame();
    },
    [onFrame],
  );

  if (error) {
    return (
      <View style={[st.fill, { justifyContent: 'center', padding: 32, backgroundColor: C.bg }]}>
        <Text style={{ color: C.ink, textAlign: 'center', marginBottom: 24 }}>{error}</Text>
        <Button label="Back" outline onPress={goBack} />
      </View>
    );
  }

  // The preview covers the view, so the 9:16 frame is scaled to fill it and cropped.
  const frameWidth = box?.frame.width ?? 720;
  const frameHeight = box?.frame.height ?? 1280;
  const scale = Math.max(size.width / frameWidth, size.height / frameHeight);
  const dx = (size.width - frameWidth * scale) / 2;
  const dy = (size.height - frameHeight * scale) / 2;
  const palm = box?.frame.palm;
  const left = palm && (box!.frame.mirrored ? size.width - (palm.right * scale + dx) : palm.left * scale + dx);

  return (
    <View style={st.fill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {ready ? (
        <PalmCamera
          style={StyleSheet.absoluteFill}
          facing={front ? 'front' : 'back'}
          active={active}
          onFrame={(e) => handle(e.nativeEvent)}
          onError={(e) => console.warn(e.nativeEvent.message)}
        />
      ) : null}
      {guide ? (
        <View
          pointerEvents="none"
          style={[st.guide, {
            left: guide.left * frameWidth * scale + dx,
            top: guide.top * frameHeight * scale + dy,
            width: (guide.right - guide.left) * frameWidth * scale,
            height: (guide.bottom - guide.top) * frameHeight * scale,
          }]}
        />
      ) : null}
      {palm ? (
        <View
          pointerEvents="none"
          style={[st.box, {
            borderColor: box!.color,
            left: left!,
            top: palm.top * scale + dy,
            width: (palm.right - palm.left) * scale,
            height: (palm.bottom - palm.top) * scale,
          }]}
        >
          {box!.label ? (
            <Text style={[st.label, { backgroundColor: box!.color }]} numberOfLines={1}>{box!.label}</Text>
          ) : null}
        </View>
      ) : null}
      <View pointerEvents="none" style={[st.scrim, { height: insets.top + 84 }]} />
      <View style={[st.overlay, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} pointerEvents="box-none">
        <View style={st.topRow}>
          <Glass label="✕" name="Close" onPress={goBack} />
          <Text style={st.title}>{title}</Text>
          <Glass label="⟲" name="Switch camera" onPress={() => { setFront((f) => !f); onSwitch(); }} />
        </View>
        <Text style={st.timing}>{timing}</Text>
        <View style={{ flex: 1 }} pointerEvents="none" />
        {children}
      </View>
    </View>
  );
}

export function Hint({ text }: { text: string }) {
  return <Text style={st.hint}>{text}</Text>;
}

export const timingText = (frame: Frame, extractMs?: number) =>
  `Detect ${frame.detectMs} ms · Extract ${extractMs === undefined ? '-' : `${extractMs} ms`}`;

function Glass({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={name} style={st.glass} onPress={onPress}>
      <Text style={{ color: '#fff', fontSize: 20 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, paddingHorizontal: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 18, fontWeight: '600' },
  timing: { color: 'rgba(255,255,255,0.7)', fontSize: 12, textAlign: 'center', marginTop: 8 },
  glass: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  guide: { position: 'absolute', borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.7)', borderRadius: 24 },
  box: { position: 'absolute', borderWidth: 3, borderRadius: 12 },
  label: { position: 'absolute', top: -32, left: 0, color: '#fff', fontWeight: '600', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, overflow: 'hidden' },
  hint: { alignSelf: 'center', color: '#fff', fontSize: 15, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 100, overflow: 'hidden', textAlign: 'center' },
});
