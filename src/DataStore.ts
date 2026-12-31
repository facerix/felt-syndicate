// Singleton store managing Felt Syndicate's local persistence
// (in-progress runs, high scores, and future roguelike unlocks).

import { v4WithTimestamp } from '/src/uuid.js';
import type { RankLabel, SuitId } from '/src/deck.js';

export const STORAGE_KEY = 'felt-syndicate-records';
export const ACTIVE_RUN_ID = 'active-run';
export const PREFERENCES_ID = 'preferences';

export interface SerializedCard {
  id: number;
  rank: RankLabel;
  suit: SuitId;
  faceDown?: boolean;
}

export interface ActiveRunRecord {
  id: typeof ACTIVE_RUN_ID;
  type: 'active-run';
  board: (SerializedCard | null)[][];
  handTray: SerializedCard[];
  score: number;
  totalRunScore: number;
  target: number;
  moves: number;
  sleights: number;
  tableIndex: number;
  heat: number;
  bestHandName: string;
  bestHandTier: number;
  favors: string[];
  swapsTaken?: number;
  pendingFavorChoices?: string[];
  isDaily?: boolean;
  dailyDate?: string;
  rngSeed?: number;
  rngState?: number;
  updatedAt: number;
}

export interface HighScoreRecord {
  id: string;
  type: 'high-score';
  score: number;
  tableReached: number;
  tierReached: number;
  bestHandName: string;
  seed?: number;
  isDaily?: boolean;
  dailyDate?: string;
  completedAt: number;
}

export interface UnlockRecord {
  id: string;
  type: 'unlock';
  key: string;
  unlockedAt: number;
}

export interface PreferencesRecord {
  id: typeof PREFERENCES_ID;
  type: 'preferences';
  welcomeSeen: boolean;
  muted?: boolean;
  cardBack?: string;
  updatedAt: number;
}

export type DataRecord = ActiveRunRecord | HighScoreRecord | UnlockRecord | PreferencesRecord;

export type ChangeType = 'init' | 'add' | 'update' | 'delete';

export interface DataStoreChangeDetail {
  items: DataRecord[];
  changeType: ChangeType;
  affectedRecords: DataRecord | DataRecord[] | string[];
}

let instance: DataStore | null = null;

class DataStore extends EventTarget {
  #items: DataRecord[] = [];
  #itemsById: Map<string, DataRecord> = new Map();

  constructor() {
    if (instance) {
      throw new Error('New instance cannot be created!!');
    }
    super();

    // Singleton: cache `this` so a second `new DataStore()` throws above.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    instance = this;
  }

  #loadRecordsFromJson(json: string): DataRecord[] {
    try {
      const records: unknown = JSON.parse(json);
      if (!Array.isArray(records)) {
        console.warn('[DataStore] Expected array JSON, falling back to empty list.');
        return [];
      }
      records.forEach((item: DataRecord, index: number) => {
        if (!item.id) {
          records[index].id = v4WithTimestamp();
        }
      });
      return records as DataRecord[];
    } catch (error) {
      console.warn('[DataStore] Failed to parse stored JSON, resetting records.', error);
      try {
        window.localStorage.setItem(STORAGE_KEY, '[]');
      } catch (storageError) {
        console.warn('[DataStore] Failed to reset stored records.', storageError);
      }
      return [];
    }
  }

  async init(): Promise<void> {
    let savedItemsJson = window.localStorage.getItem(STORAGE_KEY);
    if (!savedItemsJson) {
      savedItemsJson = '[]';
      window.localStorage.setItem(STORAGE_KEY, savedItemsJson);
    }
    this.#items = this.#loadRecordsFromJson(savedItemsJson);
    this.#reindex();

    setTimeout(() => {
      this.#emitChangeEvent('init', ['*']);
    }, 0);
  }

  import(jsonData: string): void {
    const newItems = this.#loadRecordsFromJson(jsonData);
    Array.prototype.unshift.apply(this.#items, newItems);
    this.#reindex();

    setTimeout(() => {
      this.#emitChangeEvent('init', ['*']);
    }, 0);
  }

  #saveItems(): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.#items));
  }

  #emitChangeEvent(
    changeType: ChangeType,
    affectedRecords: DataStoreChangeDetail['affectedRecords']
  ): void {
    const changeEvent = new CustomEvent<DataStoreChangeDetail>('change', {
      detail: {
        items: this.#items,
        changeType,
        affectedRecords,
      },
    });
    this.dispatchEvent(changeEvent);
  }

  #reindex(): void {
    this.#itemsById = new Map();
    this.#items.forEach(item => {
      this.#itemsById.set(item.id, item);
    });
    this.#saveItems();
  }

  get items(): DataRecord[] {
    return this.#items;
  }

  getItemById(id: string): DataRecord | undefined {
    return this.#itemsById.get(id);
  }

  addItem(record: DataRecord): void {
    if (record.type !== 'active-run' && record.type !== 'preferences') {
      record.id = v4WithTimestamp();
    }
    this.#items.unshift(record);
    this.#reindex();
    this.#emitChangeEvent('add', record);
  }

  updateItem(record: DataRecord): void {
    const index = this.#items.findIndex(rec => rec.id === record.id);
    if (index > -1) {
      this.#items[index] = record;
      this.#reindex();
      this.#emitChangeEvent('update', record);
    }
  }

  deleteItem(id: string): void {
    if (this.#itemsById.has(id)) {
      this.#items = this.#items.filter(r => r.id !== id);
      this.#reindex();
      this.#emitChangeEvent('delete', [id]);
    }
  }

  getActiveRun(): ActiveRunRecord | undefined {
    const record = this.#itemsById.get(ACTIVE_RUN_ID);
    return record?.type === 'active-run' ? record : undefined;
  }

  saveActiveRun(run: Omit<ActiveRunRecord, 'id' | 'type' | 'updatedAt'>): ActiveRunRecord {
    const record: ActiveRunRecord = {
      ...run,
      id: ACTIVE_RUN_ID,
      type: 'active-run',
      updatedAt: Date.now(),
    };
    if (this.#itemsById.has(ACTIVE_RUN_ID)) {
      this.updateItem(record);
    } else {
      this.addItem(record);
    }
    return record;
  }

  clearActiveRun(): void {
    this.deleteItem(ACTIVE_RUN_ID);
  }

  getHighScores(limit = 10): HighScoreRecord[] {
    return this.#items
      .filter((r): r is HighScoreRecord => r.type === 'high-score')
      .sort((a, b) => b.score - a.score || b.completedAt - a.completedAt)
      .slice(0, limit);
  }

  recordHighScore(entry: Omit<HighScoreRecord, 'id' | 'type' | 'completedAt'>): HighScoreRecord {
    const record: HighScoreRecord = {
      ...entry,
      id: '',
      type: 'high-score',
      completedAt: Date.now(),
    };
    this.addItem(record);
    return record;
  }

  getPreferences(): PreferencesRecord {
    const record = this.#itemsById.get(PREFERENCES_ID);
    if (record?.type === 'preferences') {
      return record;
    }
    return {
      id: PREFERENCES_ID,
      type: 'preferences',
      welcomeSeen: false,
      muted: false,
      cardBack: 'emerald_classic',
      updatedAt: 0,
    };
  }

  #savePreferences(
    patch: Partial<Omit<PreferencesRecord, 'id' | 'type' | 'updatedAt'>>
  ): PreferencesRecord {
    const existing = this.getPreferences();
    const record: PreferencesRecord = {
      ...existing,
      ...patch,
      id: PREFERENCES_ID,
      type: 'preferences',
      updatedAt: Date.now(),
    };
    if (this.#itemsById.has(PREFERENCES_ID)) {
      this.updateItem(record);
    } else {
      this.addItem(record);
    }
    return record;
  }

  hasSeenWelcome(): boolean {
    return this.getPreferences().welcomeSeen;
  }

  markWelcomeSeen(): PreferencesRecord {
    return this.#savePreferences({ welcomeSeen: true });
  }

  isMuted(): boolean {
    return this.getPreferences().muted === true;
  }

  setMuted(muted: boolean): PreferencesRecord {
    return this.#savePreferences({ muted });
  }

  getCardBack(): string {
    return this.getPreferences().cardBack || 'emerald_classic';
  }

  setCardBack(cardBack: string): PreferencesRecord {
    return this.#savePreferences({ cardBack });
  }

  getUnlocks(): UnlockRecord[] {
    return this.#items
      .filter((r): r is UnlockRecord => r.type === 'unlock')
      .sort((a, b) => a.unlockedAt - b.unlockedAt);
  }

  getUnlockedKeys(): string[] {
    return this.getUnlocks().map(u => u.key);
  }

  hasUnlock(key: string): boolean {
    return this.#items.some(r => r.type === 'unlock' && r.key === key);
  }

  /**
   * Records a lifetime UnlockRecord if not already unlocked.
   * Returns `true` when newly unlocked, `false` if previously earned.
   */
  grantUnlock(key: string): boolean {
    if (this.hasUnlock(key)) return false;
    const record: UnlockRecord = {
      id: '',
      type: 'unlock',
      key,
      unlockedAt: Date.now(),
    };
    this.addItem(record);
    return true;
  }
}

const singleton = Object.freeze(new DataStore());

export default singleton;
