import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, StatusBar, Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { HomeScreen } from './src/HomeScreen';
import { EnrollScreen, IdentifyScreen } from './src/PhotoScreens';
import { EnrolledScreen } from './src/EnrolledScreen';
import { LiveEnrollScreen } from './src/LiveEnrollScreen';
import { LiveIdentifyScreen } from './src/LiveIdentifyScreen';
import { QuickstartScreen } from './src/QuickstartScreen';
import { C } from './src/ui';

type Route = { screen: string; uri?: string };

const titles: Record<string, string> = {
  enroll: 'Enroll palm', identify: 'Identify palm', enrolled: 'Enrolled palms', quickstart: 'Quickstart',
};

export default function App() {
  const [stack, setStack] = useState<Route[]>([{ screen: 'home' }]);
  const top = stack[stack.length - 1]!;
  const nav = (screen: string, uri?: string) => setStack((all) => [...all, { screen, uri }]);
  const goBack = useCallback(() => setStack((all) => (all.length > 1 ? all.slice(0, -1) : all)), []);

  useEffect(() => {
    if (stack.length <= 1) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [stack.length, goBack]);

  const camera = top.screen === 'liveEnroll' || top.screen === 'liveIdentify';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      {camera ? (
        top.screen === 'liveEnroll' ? <LiveEnrollScreen goBack={goBack} /> : <LiveIdentifyScreen goBack={goBack} />
      ) : top.screen === 'home' ? (
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <HomeScreen nav={nav} />
        </View>
      ) : (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.brandPrimary }}>
          <View style={st.bar}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={st.back}>
              <Text style={st.backText}>‹ Back</Text>
            </TouchableOpacity>
            <Text style={st.title}>{titles[top.screen]}</Text>
            <View style={st.back} />
          </View>
          <View style={{ flex: 1, backgroundColor: C.bg }}>
            {top.screen === 'enroll' ? (
              <EnrollScreen uri={top.uri!} goBack={goBack} />
            ) : top.screen === 'identify' ? (
              <IdentifyScreen uri={top.uri!} goBack={goBack} />
            ) : top.screen === 'enrolled' ? (
              <EnrolledScreen />
            ) : (
              <QuickstartScreen />
            )}
          </View>
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 12 },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  back: { width: 64, minHeight: 48, justifyContent: 'center' },
  backText: { color: '#fff', fontSize: 16 },
});
