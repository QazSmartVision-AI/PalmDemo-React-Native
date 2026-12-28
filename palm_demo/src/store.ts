import AsyncStorage from '@react-native-async-storage/async-storage';
import { scores } from 'react-native-qsvpalm';

export interface Person {
  id: string;
  name: string;
  enrolledAt: number;
  /** 512-byte palm templates, base64. */
  templates: string[];
}

export interface Match {
  person: Person;
  score: number;
}

const KEY = 'palms';

/** Enrolled people: names and palm templates. 1:N search compares a probe with every template. */
class PalmStore {
  private constructor(private list: Person[]) {}

  static async open(): Promise<PalmStore> {
    let list: Person[] = [];
    try {
      list = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    } catch {
      // Unreadable: start empty.
    }
    return new PalmStore(list.filter((p) => p.templates?.length > 0));
  }

  get people(): Person[] {
    return this.list;
  }

  /** Case-insensitive lookup by name. */
  find(name: string): Person | undefined {
    const clean = name.trim().toLowerCase();
    return this.list.find((p) => p.name.toLowerCase() === clean);
  }

  /** A name that is already enrolled gets these as extra templates; otherwise a new person. */
  async enroll(name: string, templates: string[]): Promise<Person> {
    const existing = this.find(name);
    const person: Person = existing
      ? { ...existing, templates: [...existing.templates, ...templates] }
      : {
          id: `${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
          name: name.trim(),
          enrolledAt: Date.now(),
          templates,
        };
    await this.save(existing ? this.list.map((p) => (p.id === person.id ? person : p)) : [...this.list, person]);
    return person;
  }

  /** Up to maxResults people, highest score first. A person's score is their best template's. */
  async search(probe: string, maxResults: number): Promise<Match[]> {
    const people = this.list;
    if (people.length === 0) return [];
    const all = await scores(probe, people.flatMap((p) => p.templates));
    let next = 0;
    return people
      .map((person) => ({ person, score: Math.max(...all.slice(next, (next += person.templates.length))) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
  }

  delete(id: string) {
    return this.save(this.list.filter((p) => p.id !== id));
  }

  clear() {
    return this.save([]);
  }

  /** Applies a change only if it can be saved. */
  private async save(updated: Person[]) {
    await AsyncStorage.setItem(KEY, JSON.stringify(updated));
    this.list = updated;
  }
}

let opened: Promise<PalmStore> | undefined;
export const getStore = () => (opened ??= PalmStore.open());

const firstNames = [
  'Aruzhan', 'Alikhan', 'Aigerim', 'Nursultan', 'Dana', 'Timur', 'Madina', 'Yerlan',
  'Asel', 'Daniyar', 'Kamila', 'Arman', 'Zarina', 'Bekzat', 'Aliya', 'Sanzhar',
  'Alex', 'Maria', 'David', 'Emma', 'Lucas', 'Sofia', 'Leo', 'Mia',
];

/** A random name that is not taken (ignoring case), so saving it creates a new person. */
export function randomName(taken: string[]): string {
  const lowered = new Set(taken.map((n) => n.toLowerCase()));
  for (;;) {
    const name = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${10 + Math.floor(Math.random() * 90)}`;
    if (!lowered.has(name.toLowerCase())) return name;
  }
}
