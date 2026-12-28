import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, Text, TextInput, View } from 'react-native';
import { analyzePhoto, type Photo } from 'react-native-qsvpalm';
import { Config } from './config';
import { isCut } from './gate';
import { getSdk } from './sdk';
import { getStore, randomName, type Match } from './store';
import { Avatar, Button, C, errorText, people, s } from './ui';

interface Analysis {
  template: string;
  preview: string;
}

/** The template and a small copy of one photo. Enrolling also rejects cut-off and blurred palms. */
async function analyze(uri: string, enrolling = false): Promise<Analysis> {
  await getSdk();
  const photo: Photo = await analyzePhoto(uri, Config.maxImageEdge);
  const { palm } = photo;
  if (!palm) throw new Error('No palm was found in this photo.');
  if (!palm.usable) throw new Error('Show the inner side of the hand, flat and facing the camera.');
  if (enrolling && isCut(palm, photo.width, photo.height)) {
    throw new Error('Part of the palm is cut off. Use a photo with the whole palm inside it.');
  }
  if (enrolling && photo.sharpness! < Config.minSharpness) {
    throw new Error('This photo is too blurry to enroll. Use a sharper one.');
  }
  return { template: photo.template!, preview: `data:image/jpeg;base64,${photo.preview}` };
}

function PhotoImage({ uri, size }: { uri: string; size: number }) {
  return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size * 0.14 }} />;
}

function Waiting({ error, goBack }: { error?: string; goBack: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      {error ? (
        <>
          <Text style={[s.text, { fontSize: 16, marginBottom: 24 }]}>{error}</Text>
          <Button label="Choose another photo" outline onPress={goBack} style={{ paddingHorizontal: 20 }} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={[s.text, { marginTop: 16 }]}>Analyzing palm…</Text>
        </>
      )}
    </View>
  );
}

/** Analyzes a photo and enrolls its palm under a name. */
export function EnrollScreen({ uri, goBack }: { uri: string; goBack: () => void }) {
  const [analysis, setAnalysis] = useState<Analysis>();
  const [similar, setSimilar] = useState<Match>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const result = await analyze(uri, true);
      const store = await getStore();
      const best = (await store.search(result.template, 1))[0];
      // Probably someone already enrolled: suggest adding this photo to them.
      const found = best && best.score > Config.matchThreshold ? best : undefined;
      setSimilar(found);
      setName(found?.person.name ?? randomName(store.people.map((p) => p.name)));
      setAnalysis(result);
    })().catch((e) => setError(errorText(e)));
  }, [uri]);

  async function enroll() {
    setSaving(true);
    try {
      const store = await getStore();
      const existing = store.find(name) !== undefined;
      const person = await store.enroll(name, [analysis!.template]);
      Alert.alert(existing ? `Added photo ${person.templates.length} for ${person.name}` : `${person.name} enrolled`);
      goBack();
    } catch (e) {
      Alert.alert(errorText(e));
      setSaving(false);
    }
  }

  if (!analysis) return <Waiting error={error} goBack={goBack} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 24, alignItems: 'stretch' }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center' }}>
        <PhotoImage uri={analysis.preview} size={220} />
      </View>
      {similar ? (
        <Text style={[s.text, { marginTop: 16 }]}>
          This looks like {similar.person.name} (score {similar.score.toFixed(2)}). Saving under the same name adds
          this photo to them.
        </Text>
      ) : null}
      <Text style={{ color: C.mute, marginTop: 24, marginBottom: 4 }}>Name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        style={{ borderWidth: 1, borderColor: C.chip, borderRadius: 8, padding: 12, color: C.ink, marginBottom: 16 }}
      />
      <Button label="Enroll" onPress={enroll} disabled={!name.trim() || saving} />
    </ScrollView>
  );
}

/** Analyzes a photo and identifies its palm against the enrolled people (1:N). */
export function IdentifyScreen({ uri, goBack }: { uri: string; goBack: () => void }) {
  const [result, setResult] = useState<{ preview: string; candidates: Match[]; enrolled: number; millis: number }>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    (async () => {
      const analysis = await analyze(uri);
      const store = await getStore();
      const start = Date.now();
      const candidates = await store.search(analysis.template, Config.topMatches);
      const millis = Date.now() - start;
      setResult({ preview: analysis.preview, candidates, millis, enrolled: store.people.length });
    })().catch((e) => setError(errorText(e)));
  }, [uri]);

  if (!result) return <Waiting error={error} goBack={goBack} />;
  const threshold = Config.matchThreshold;
  const best = result.candidates[0];
  const match = best && best.score > threshold ? best : undefined;
  return (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
        <View style={{ alignItems: 'center' }}>
          <PhotoImage uri={result.preview} size={140} />
          <Text style={[s.text, { marginTop: 8 }]}>Photo</Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <View style={{ height: 140, justifyContent: 'center' }}>
            <Avatar name={match?.person.name} size={120} />
          </View>
          <Text style={[s.text, { marginTop: 8 }]}>Best match</Text>
        </View>
      </View>
      <Text style={[s.text, { fontSize: 24, fontWeight: '700', marginTop: 20 }, match && { color: C.live }]}>
        {result.enrolled === 0 ? 'No one is enrolled yet' : match?.person.name ?? 'Unknown person'}
      </Text>
      <Text style={[s.text, { marginTop: 4, marginBottom: 20 }]}>
        {result.enrolled === 0
          ? 'Enroll a palm first, then identify.'
          : match
            ? `Match score ${match.score.toFixed(2)} (threshold ${threshold.toFixed(2)})`
            : `No enrolled person scored above ${threshold.toFixed(2)}.`}
      </Text>
      {result.enrolled > 0 ? (
        <View style={s.card}>
          <Text style={{ color: C.ink, fontWeight: '600' }}>
            Top matches · {people(result.enrolled)} searched in {result.millis.toFixed(0)} ms
          </Text>
          {result.candidates.map((c) => (
            <View key={c.person.id} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
              <Avatar name={c.person.name} size={40} />
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={{ color: C.ink, marginBottom: 4 }}>{c.person.name}</Text>
                <View style={{ height: 4, borderRadius: 2, backgroundColor: C.chip }}>
                  <View
                    style={{
                      height: 4, borderRadius: 2, width: `${Math.round(c.score * 100)}%`,
                      backgroundColor: c.score > threshold ? C.live : C.neutral,
                    }}
                  />
                </View>
              </View>
              <Text style={{ color: C.ink }}>{c.score.toFixed(2)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Button label="Done" onPress={goBack} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}
