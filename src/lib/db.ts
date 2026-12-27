import type {
  AppSettings,
  Folder,
  LocalAudioFile,
  Playlist,
  Track,
} from "@/types/music";

const DB_NAME = "sonora_library_v1";
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  accent: "green",
  defaultSort: "dateAdded",
  displayName: "",
  defaultAudioFormat: "MP3",
  enabledSources: {
    musicbrainz: true,
    jamendo: true,
    archive: true,
  },
  autoSaveDownloadedToLibrary: true,
};

type StoreName = "tracks" | "playlists" | "folders" | "downloads" | "settings";

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDB(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error("IndexedDB is not available in this environment."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("tracks")) {
        const trackStore = db.createObjectStore("tracks", { keyPath: "id" });
        trackStore.createIndex("dateAdded", "dateAdded", { unique: false });
      }
      if (!db.objectStoreNames.contains("playlists")) {
        const playlistStore = db.createObjectStore("playlists", { keyPath: "id" });
        playlistStore.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("folders")) {
        db.createObjectStore("folders", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("downloads")) {
        const downloadStore = db.createObjectStore("downloads", { keyPath: "id" });
        downloadStore.createIndex("dateAdded", "dateAdded", { unique: false });
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open local database."));
    };
  });

  return dbPromise;
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  if (!isIndexedDBAvailable()) return [];
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Failed to read ${storeName}.`));
  });
}

async function putInStore<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Failed to save to ${storeName}.`));
  });
}

async function putManyInStore<T>(storeName: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    for (const value of values) {
      store.put(value);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Failed to bulk save to ${storeName}.`));
  });
}

async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Failed to delete from ${storeName}.`));
  });
}

async function getFromStore<T>(storeName: StoreName, key: string): Promise<T | undefined> {
  if (!isIndexedDBAvailable()) return undefined;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`Failed to read key from ${storeName}.`));
  });
}

export const db = {
  // Tracks
  getAllTracks: () => getAllFromStore<Track>("tracks"),
  putTrack: (track: Track) => putInStore("tracks", track),
  putTracks: (tracks: Track[]) => putManyInStore("tracks", tracks),
  deleteTrack: (id: string) => deleteFromStore("tracks", id),

  // Playlists
  getAllPlaylists: () => getAllFromStore<Playlist>("playlists"),
  putPlaylist: (playlist: Playlist) => putInStore("playlists", playlist),
  putPlaylists: (playlists: Playlist[]) => putManyInStore("playlists", playlists),
  deletePlaylist: (id: string) => deleteFromStore("playlists", id),

  // Folders
  getAllFolders: () => getAllFromStore<Folder>("folders"),
  putFolder: (folder: Folder) => putInStore("folders", folder),
  deleteFolder: (id: string) => deleteFromStore("folders", id),

  // Downloads (authorized local audio files)
  getAllDownloads: () => getAllFromStore<LocalAudioFile>("downloads"),
  getDownload: (id: string) => getFromStore<LocalAudioFile>("downloads", id),
  putDownload: (file: LocalAudioFile) => putInStore("downloads", file),
  deleteDownload: (id: string) => deleteFromStore("downloads", id),

  // Settings
  async getSettings(): Promise<AppSettings> {
    const record = await getFromStore<{ key: string; value: Partial<AppSettings> }>(
      "settings",
      "app"
    );
    const saved = record?.value ?? {};
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      enabledSources: {
        ...DEFAULT_SETTINGS.enabledSources,
        ...(saved.enabledSources ?? {}),
      },
    };
  },
  async saveSettings(settings: AppSettings): Promise<void> {
    await putInStore("settings", { key: "app", value: settings });
  },

  // Clear all local cache/data
  async clearAll(): Promise<void> {
    if (!isIndexedDBAvailable()) return;
    const database = await openDB();
    const stores: StoreName[] = ["tracks", "playlists", "folders", "downloads", "settings"];
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(stores, "readwrite");
      for (const name of stores) {
        tx.objectStore(name).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to clear local database."));
    });
  },
};
