import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type UserRole = "teacher" | "student" | "parent";

export type ChildSummary = {
  registration_no: string;
  first_name?: string;
  surname?: string;
  grade?: string;
  stream?: string;
};

export type AuthUser = {
  id: string | number;
  username: string;
  name: string;
  display_name?: string;
  email?: string | null;
  role: UserRole;
  school_id?: number | null;
  school_name?: string | null;
  registration_no?: string | null;
  is_class_teacher?: boolean;
  children?: ChildSummary[];
};

const KEYS = {
  access: "shulebase_access_token",
  refresh: "shulebase_refresh_token",
  user: "shulebase_user",
} as const;

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota/privacy mode errors on web
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const authStorage = {
  async getAccessToken(): Promise<string | null> {
    return getItem(KEYS.access);
  },

  async getRefreshToken(): Promise<string | null> {
    return getItem(KEYS.refresh);
  },

  async setTokens(access: string, refresh?: string | null): Promise<void> {
    await setItem(KEYS.access, access);
    if (refresh) {
      await setItem(KEYS.refresh, refresh);
    }
  },

  async getUser(): Promise<AuthUser | null> {
    const raw = await getItem(KEYS.user);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  },

  async setUser(user: AuthUser): Promise<void> {
    await setItem(KEYS.user, JSON.stringify(user));
  },

  async setSession(
    access: string,
    user: AuthUser,
    refresh?: string | null
  ): Promise<void> {
    await this.setTokens(access, refresh);
    await this.setUser(user);
  },

  async hasSession(): Promise<boolean> {
    const [access, user] = await Promise.all([
      this.getAccessToken(),
      this.getUser(),
    ]);
    return Boolean(access && user);
  },

  async clear(): Promise<void> {
    await Promise.all([
      deleteItem(KEYS.access),
      deleteItem(KEYS.refresh),
      deleteItem(KEYS.user),
    ]);
  },
};
