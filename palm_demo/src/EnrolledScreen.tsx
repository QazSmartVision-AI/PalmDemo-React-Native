import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { getStore, type Person } from './store';
import { Avatar, Button, C, errorText, people, s } from './ui';

/** Grid of enrolled people with their initials. */
export function EnrolledScreen() {
  const [list, setList] = useState<Person[]>();

  const reload = () => getStore().then((store) => setList(store.people));
  useEffect(() => {
    reload();
  }, []);

  const confirm = (title: string, message: string, action: string, run: () => Promise<void>) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () => run().catch((e) => Alert.alert(errorText(e))).then(reload),
      },
    ]);

  if (!list) return null;
  if (list.length === 0) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Text style={s.text}>No palms enrolled{'\n\n'}Use Enroll palm on the home screen to add people.</Text>
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 12 }}>
      <Text style={[s.text, { marginBottom: 12 }]}>{people(list.length)}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {list.map((p) => (
          <View key={p.id} style={[s.card, { width: '48%', alignItems: 'center' }]}>
            <Avatar name={p.name} size={80} />
            <Text style={{ color: C.ink, fontWeight: '600', marginTop: 10 }}>{p.name}</Text>
            <Text style={[s.text, { color: C.mute, fontSize: 12 }]}>
              {p.templates.length} {p.templates.length === 1 ? 'photo' : 'photos'}
              {'\n'}
              {new Date(p.enrolledAt).toLocaleDateString()}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={{ padding: 8 }}
              onPress={() =>
                confirm(`Delete ${p.name}?`, 'Their palm data will be removed from this device.', 'Delete', async () =>
                  (await getStore()).delete(p.id),
                )
              }
            >
              <Text style={{ color: C.spoof }}>Delete</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
      <Button
        label="Delete all"
        outline
        onPress={() =>
          confirm('Delete all enrolled palms?', "Everyone's palm data will be removed from this device.", 'Delete all',
            async () => (await getStore()).clear())
        }
      />
    </ScrollView>
  );
}
