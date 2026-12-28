import React from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { C, s } from './ui';

const steps: [string, string, string][] = [
  ['Add the package', 'Then rebuild the app; on iOS run pod install', `npm install ../react-native-qsvpalm`],
  ['Create the SDK', 'Once, with the license for your app ID', `import * as Palm from 'react-native-qsvpalm';

await Palm.create(license);`],
  ['Read a photo', 'A file or content URI', `const photo = await Palm.analyzePhoto(uri);
if (photo.palm?.usable) {
  const template = photo.template;
}`],
  ['Camera frames', 'One frame at a time, until released', `<Palm.PalmCamera
  facing="back"
  active
  onFrame={async ({ nativeEvent }) => {
    if (nativeEvent.palm?.usable) {
      const { template } =
        await Palm.extractFrame();
    }
    Palm.releaseFrame();
  }}
/>`],
  ['Compare', 'Scores above 0.71 are the same palm', `const score = await Palm.verify(first, second);
const samePalm = score > 0.71;`],
];

/** How to add the SDK and read a first result. Long-press the code to copy it. */
export function QuickstartScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={{ color: C.ink }}>Detect and compare palms on the device, in a photo or a camera frame.</Text>
      {steps.map(([title, note, code], i) => (
        <View key={title} style={{ marginTop: 20 }}>
          <Text style={{ color: C.ink, fontSize: 16, fontWeight: '600' }}>{i + 1}. {title}</Text>
          <Text style={{ color: C.mute, fontSize: 12, marginBottom: 8 }}>{note}</Text>
          <ScrollView horizontal style={[s.card, { backgroundColor: C.chip }]}>
            <Text selectable style={{ color: C.ink, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 }}>{code}</Text>
          </ScrollView>
        </View>
      ))}
    </ScrollView>
  );
}
