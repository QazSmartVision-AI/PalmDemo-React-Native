import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { extractFrame, releaseFrame, type Frame } from 'react-native-qsvpalm';
import { CameraScreen, Hint, timingText, type Box } from './CameraScreen';
import { Config } from './config';
import { HINT_NO_PALM, HINT_STILL, IDENTIFICATION, PalmGate } from './gate';
import { getStore } from './store';
import { Avatar, Button, C } from './ui';

const STOP_ON_MATCH = 'stopOnMatch';

interface Result {
  enrolled: number;
  score: number;
  name?: string;
}

/**
 * Identifies from the live camera (1:N). "Real-time" keeps analyzing and updating the result;
 * "Stop on match" stops once a palm is identified as an enrolled person and shows the result.
 */
export function LiveIdentifyScreen({ goBack }: { goBack: () => void }) {
  const gate = useRef(new PalmGate(IDENTIFICATION)).current;
  const holding = useRef(false);
  const stopRef = useRef(true);
  const [stopOnMatch, setStopOnMatch] = useState(true);
  const [box, setBox] = useState<Box>();
  const [hint, setHint] = useState(HINT_NO_PALM);
  const [timing, setTiming] = useState('');
  const [result, setResult] = useState<Result>();
  const [match, setMatch] = useState<{ name: string; score: number }>();
  const threshold = Config.matchThreshold.toFixed(2);

  useEffect(() => {
    AsyncStorage.getItem(STOP_ON_MATCH).then((value) => setMode(value !== 'false'));
  }, []);

  function setMode(stop: boolean) {
    stopRef.current = stop;
    setStopOnMatch(stop);
    AsyncStorage.setItem(STOP_ON_MATCH, String(stop));
  }

  async function onFrame(frame: Frame) {
    if (holding.current) return true;
    const message = gate.check(frame.palm, frame.width, frame.height);
    if (message) {
      setTiming(timingText(frame));
      setBox({ frame, color: C.brandAccent });
      // While the palm settles, keep the last result on screen.
      if (message !== HINT_STILL) {
        setResult(undefined);
        setHint(message);
      }
      return false;
    }
    const got = await extractFrame();
    const store = await getStore();
    const best = (await store.search(got.template!, 1))[0];
    const name = best && best.score > Config.matchThreshold ? best.person.name : undefined;
    const score = best?.score ?? 0;
    setTiming(timingText(frame, got.extractMs));
    setBox({ frame, color: name ? C.live : C.unknown, label: name ?? 'Unknown person' });
    setResult({ enrolled: store.people.length, score, name });
    if (!stopRef.current || !name) return false;
    holding.current = true;
    setMatch({ name, score });
    return true;
  }

  function scanAgain() {
    setMatch(undefined);
    setResult(undefined);
    setBox(undefined);
    setHint(HINT_NO_PALM);
    gate.reset();
    holding.current = false;
    releaseFrame();
  }

  return (
    <CameraScreen
      title="Identify palm"
      box={box}
      timing={timing}
      goBack={goBack}
      onSwitch={() => { gate.reset(); setBox(undefined); setResult(undefined); }}
      onFrame={onFrame}
    >
      {result ? (
        <View style={st.panel}>
          <Avatar name={result.name} size={64} />
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={{ color: result.name ? C.cameraLive : '#fff', fontSize: 18, fontWeight: '700' }}>
              {result.name ?? (result.enrolled === 0 ? 'No one is enrolled yet' : 'Unknown person')}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.78)' }}>
              {result.name
                ? `Match score ${result.score.toFixed(2)} (threshold ${threshold})`
                : result.enrolled === 0
                  ? 'Enroll a palm first, then identify.'
                  : `Closest score ${result.score.toFixed(2)} (threshold ${threshold})`}
            </Text>
          </View>
        </View>
      ) : (
        <Hint text={hint} />
      )}
      <View style={st.modes}>
        {([['Real-time', false], ['Stop on match', true]] as const).map(([label, stop]) => (
          <TouchableOpacity
            key={label}
            accessibilityRole="button"
            onPress={() => setMode(stop)}
            style={[st.mode, stopOnMatch === stop && { backgroundColor: '#fff' }]}
          >
            <Text style={{ color: stopOnMatch === stop ? C.brandPrimary : '#fff', fontWeight: '600' }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Modal visible={match !== undefined} animationType="slide" onRequestClose={scanAgain}>
        <View style={st.match}>
          <Text style={{ color: C.mute, fontSize: 18 }}>Person identified</Text>
          <View style={{ marginVertical: 24 }}>
            <Avatar name={match?.name} size={160} />
          </View>
          <Text style={{ color: C.live, fontSize: 28, fontWeight: '700' }}>{match?.name}</Text>
          <Text style={{ color: C.ink, marginTop: 8, marginBottom: 40 }}>
            Match score {match?.score.toFixed(2)} (threshold {threshold})
          </Text>
          <Button label="Done" onPress={goBack} style={{ alignSelf: 'stretch' }} />
          <Button label="Scan again" outline onPress={scanAgain} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </View>
      </Modal>
    </CameraScreen>
  );
}

const st = StyleSheet.create({
  panel: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, backgroundColor: C.panel },
  modes: { flexDirection: 'row', backgroundColor: C.panel, borderRadius: 100, padding: 4, marginTop: 12 },
  mode: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 100 },
  match: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
