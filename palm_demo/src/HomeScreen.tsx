import React, { useEffect, useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet, Alert, Image, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { launchImageLibrary } from 'react-native-image-picker';
import { applicationId } from 'react-native-qsvpalm';
import { getSdk } from './sdk';
import { getStore } from './store';
import { C, people } from './ui';

/** Home: Enroll, Identify, the list of enrolled palms, the quickstart and the license status. */
export function HomeScreen({ nav }: { nav: (screen: string, uri?: string) => void }) {
  const [license, setLicense] = useState<{ ok?: boolean; text: string }>({ text: 'Checking…' });
  const [count, setCount] = useState(0);
  const insets = useSafeAreaInsets();
  const tall = useWindowDimensions().height >= 720;

  useEffect(() => {
    getSdk()
      .then(() => setLicense({ ok: true, text: 'Activated' }))
      .catch((e: Error) => setLicense({ ok: false, text: `Not activated · ${e.message}` }));
    getStore().then((store) => setCount(store.people.length));
  }, []);

  const pick = async (screen: string) => {
    const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
    const uri = result.assets?.[0]?.uri;
    if (uri) nav(screen, uri);
  };

  const chooseSource = (identify: boolean) =>
    Alert.alert(
      identify ? 'Identify palm' : 'Enroll palm',
      undefined,
      [
        { text: 'Live camera', onPress: () => nav(identify ? 'liveIdentify' : 'liveEnroll') },
        { text: 'Choose from gallery', onPress: () => pick(identify ? 'identify' : 'enroll') },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true },
    );

  const showLicense = async () =>
    Alert.alert(
      'Palm SDK license',
      `Status: ${license.ok ? 'Activated' : license.text}\nThis app: ${await applicationId()}`,
    );

  return (
    <ScrollView>
      <View style={[st.header, { paddingTop: insets.top + (tall ? 14 : 12) }]}>
        <View style={st.brandRow}>
          <Image source={require('./qazsmartvision-logo.png')} style={st.logo} />
          <Text style={st.brand}>QazSmartVision.AI</Text>
        </View>
        <Text style={[st.title, { fontSize: tall ? 36 : 28 }]}>Palm Demo</Text>
        <Text style={st.tagline}>On-device palm recognition</Text>
      </View>
      <View style={{ padding: tall ? 20 : 16 }}>
        <Card icon="＋" title="Enroll palm" subtitle="From a photo or the camera" onPress={() => chooseSource(false)} />
        <Card icon="✋" title="Identify palm" subtitle="Live camera or a photo" onPress={() => chooseSource(true)} />
        <Card icon="☰" title="Enrolled palms" subtitle={people(count)} onPress={() => nav('enrolled')} />
        <Card icon="▤" title="Quickstart" subtitle="Add the SDK, read a first result" onPress={() => nav('quickstart')} />
        <Card
          icon={license.ok === false ? '!' : '✓'}
          title="License"
          subtitle={license.text}
          color={license.ok === undefined ? undefined : license.ok ? C.live : C.spoof}
          onPress={showLicense}
        />
      </View>
    </ScrollView>
  );
}

function Card({ icon, title, subtitle, color, onPress }: {
  icon: string; title: string; subtitle: string; color?: string; onPress: () => void;
}) {
  return (
    <TouchableOpacity accessibilityRole="button" style={st.card} activeOpacity={0.8} onPress={onPress}>
      <View style={st.icon}>
        <Text style={{ fontSize: 22, color: color ?? C.primary }}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={st.cardTitle}>{title}</Text>
        <Text style={{ color: color ?? C.mute, marginTop: 2 }} numberOfLines={2}>{subtitle}</Text>
      </View>
      <Text style={{ color: C.mute, fontSize: 22 }}>›</Text>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  header: { backgroundColor: C.brandPrimary, paddingHorizontal: 24, paddingBottom: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40 },
  brand: { color: '#fff', fontSize: 18, fontWeight: '700' },
  title: { color: '#fff', fontWeight: '700', marginTop: 12 },
  tagline: { color: C.brandAccent, fontSize: 16, marginTop: 6 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  icon: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#E7EEFB', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
});
