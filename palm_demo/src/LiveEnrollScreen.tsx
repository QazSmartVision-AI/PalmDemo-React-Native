import React, { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Text, TextInput, View } from 'react-native';
import { extractFrame, releaseFrame, verify, type Frame } from 'react-native-qsvpalm';
import { CameraScreen, Hint, timingText, type Box } from './CameraScreen';
import { Config } from './config';
import { ENROLLMENT, HINT_NO_PALM, HINT_STILL, PalmGate } from './gate';
import { getStore, randomName } from './store';
import { Button, C, errorText, s } from './ui';

const SAMPLES = 3;
const SAMPLE_GAP_MS = 400;

interface Naming {
  samples: string[];
  similar?: string;
  taken: string[];
}

/**
 * Enrolls from the live camera without a shutter: takes SAMPLES templates of the same palm while
 * it is held still, then asks for a name.
 */
export function LiveEnrollScreen({ goBack }: { goBack: () => void }) {
  const gate = useRef(new PalmGate(ENROLLMENT)).current;
  const templates = useRef<string[]>([]);
  const lastSample = useRef(0);
  const holding = useRef(false);
  const [box, setBox] = useState<Box>();
  const [hint, setHint] = useState(HINT_NO_PALM);
  const [timing, setTiming] = useState('');
  const [naming, setNaming] = useState<Naming>();
  const [name, setName] = useState('');

  async function onFrame(frame: Frame) {
    if (holding.current) return true;
    let message = gate.check(frame.palm, frame.width, frame.height);
    let extractMs: number | undefined;
    // A short pause between samples so they are not the same instant.
    if (!message && Date.now() - lastSample.current >= SAMPLE_GAP_MS) {
      // A blurred scan would be stored and weaken every later match.
      const got = await extractFrame(true, Config.minSharpness);
      extractMs = got.extractMs;
      const first = templates.current[0];
      if (!got.template) message = 'Image is blurry. Hold still';
      else if (first && (await verify(first, got.template)) <= Config.matchThreshold) {
        message = 'Keep showing the same palm';
      } else {
        templates.current.push(got.template);
        lastSample.current = Date.now();
      }
    }
    const count = templates.current.length;
    setTiming(timingText(frame, extractMs));
    setBox({ frame, color: message ? C.brandAccent : C.cameraLive });
    setHint(message && count === 0 ? message : `${message ?? HINT_STILL}  ${count}/${SAMPLES}`);
    if (count < SAMPLES) return false;

    holding.current = true;
    const store = await getStore();
    const best = (await store.search(templates.current[0]!, 1))[0];
    const similar = best && best.score > Config.matchThreshold ? best.person.name : undefined;
    const taken = store.people.map((p) => p.name);
    setName(similar ?? randomName(taken));
    setNaming({ samples: [...templates.current], similar, taken });
    return true;
  }

  function scanAgain() {
    templates.current = [];
    gate.reset();
    setNaming(undefined);
    holding.current = false;
    releaseFrame();
  }

  async function save() {
    const value = name.trim() || randomName(naming!.taken);
    try {
      await (await getStore()).enroll(value, naming!.samples);
      Alert.alert(`${value} enrolled`);
    } catch (e) {
      Alert.alert(errorText(e));
    }
    goBack();
  }

  return (
    <CameraScreen
      title="Enroll palm"
      guide={ENROLLMENT.guide}
      box={box}
      timing={timing}
      goBack={goBack}
      onSwitch={() => { gate.reset(); setBox(undefined); }}
      onFrame={onFrame}
    >
      <Hint text={hint} />
      <Modal visible={naming !== undefined} transparent animationType="fade" onRequestClose={() => {}}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.5)' }}
        >
          <View style={s.card}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: C.ink, marginBottom: 8 }}>Name</Text>
            {naming?.similar ? (
              <Text style={{ color: C.mute, marginBottom: 8 }}>
                This palm looks like {naming.similar}. Saving under the same name adds these scans to them.
              </Text>
            ) : null}
            <TextInput
              value={name}
              onChangeText={setName}
              selectTextOnFocus
              style={{ borderWidth: 1, borderColor: C.chip, borderRadius: 8, padding: 12, color: C.ink, marginBottom: 12 }}
            />
            <Button label="Enroll" onPress={save} />
            <Button label="Scan again" outline onPress={scanAgain} style={{ marginTop: 8 }} />
            <Button label="Cancel" outline onPress={goBack} style={{ marginTop: 8 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </CameraScreen>
  );
}
