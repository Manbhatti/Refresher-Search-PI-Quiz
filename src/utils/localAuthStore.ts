import { COURSE_TOPICS_DATA } from '../data/courseData.ts';
import type {
  ProtectionSettings,
  PublicUser,
  StudyProgressState,
  UserRole,
} from '../types/study.ts';
import { computeProgressSummary } from './studyProgress.ts';

interface StoredUserRecord {
  id: string;
  username: string;
  displayUsername: string;
  role: UserRole;
  fullName: string;
  collegeName: string;
  passwordHash: string; // salt:sha256Hex
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  progress: StudyProgressState;
}

interface LocalStoreSchema {
  adminClaimed: boolean;
  settings: ProtectionSettings;
  users: StoredUserRecord[];
}

const STORAGE_KEY = 'ds_study_hub_store_v1';

export function createDefaultProgress(
  fullName = '',
  collegeName = 'Mantec College UK'
): StudyProgressState {
  return {
    registration: {
      fullName,
      collegeName: collegeName || 'Mantec College UK',
      studyDate: '2026-12-10',
      declarationSigned: false,
    },
    readTopics: {},
    shortAnswers: {},
    mcqAnswers: {},
  };
}

function readStore(): LocalStoreSchema {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        adminClaimed: false,
        settings: { allowPdfReportExport: true, restrictCopyAndSource: true },
        users: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreSchema>;
    return {
      adminClaimed: Boolean(parsed.adminClaimed),
      settings: {
        allowPdfReportExport: parsed.settings?.allowPdfReportExport ?? true,
        restrictCopyAndSource: parsed.settings?.restrictCopyAndSource ?? true,
      },
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
  } catch {
    return {
      adminClaimed: false,
      settings: { allowPdfReportExport: true, restrictCopyAndSource: true },
      users: [],
    };
  }
}

function writeStore(store: LocalStoreSchema): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordWithSalt(password: string, existingSalt?: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  if (!existingSalt) {
    window.crypto.getRandomValues(saltBytes);
  }
  const salt = existingSalt || toHex(saltBytes);
  const encoded = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return `${salt}:${toHex(new Uint8Array(digest))}`;
}

async function verifyPasswordHash(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expected] = parts;
  if (!salt || !expected) return false;
  const computed = await hashPasswordWithSalt(password, salt);
  return computed === `${salt}:${expected}`;
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidUsername(raw: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(raw.trim());
}

function isValidPassword(raw: string): boolean {
  return typeof raw === 'string' && raw.length >= 4 && raw.length <= 128;
}

function toPublicUser(user: StoredUserRecord): PublicUser {
  const summary = computeProgressSummary(COURSE_TOPICS_DATA, user.progress);
  return {
    id: user.id,
    username: user.displayUsername || user.username,
    role: user.role,
    fullName: user.fullName,
    collegeName: user.collegeName,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    progressSummary: {
      overallPct: summary.overallPct,
      readCount: summary.readCount,
      totalTopics: summary.totalTopics,
      correctMcq: summary.correctMcq,
      totalMcq: summary.totalMcq,
    },
  };
}

export function needsInitialAdminSetup(): boolean {
  const store = readStore();
  const hasAdmin = store.users.some((u) => u.role === 'admin' && u.active);
  return !store.adminClaimed && !hasAdmin;
}

export function getProtectionSettings(): ProtectionSettings {
  return readStore().settings;
}

export function updateProtectionSettings(
  patch: Partial<ProtectionSettings>
): ProtectionSettings {
  const store = readStore();
  if (typeof patch.allowPdfReportExport === 'boolean') {
    store.settings.allowPdfReportExport = patch.allowPdfReportExport;
  }
  if (typeof patch.restrictCopyAndSource === 'boolean') {
    store.settings.restrictCopyAndSource = patch.restrictCopyAndSource;
  }
  writeStore(store);
  return store.settings;
}

export async function claimInitialAdmin(
  usernameInput: string,
  password: string,
  fullName = 'Course Administrator'
): Promise<{ ok: true; user: PublicUser; settings: ProtectionSettings } | { ok: false; error: string }> {
  const store = readStore();
  if (store.adminClaimed || store.users.some((u) => u.role === 'admin')) {
    return { ok: false, error: 'Administrator setup has already been completed.' };
  }
  if (!isValidUsername(usernameInput)) {
    return {
      ok: false,
      error: 'Username must be 3 to 40 characters using letters, numbers, dots, underscores, or hyphens.',
    };
  }
  if (!isValidPassword(password)) {
    return { ok: false, error: 'Password must be between 4 and 128 characters.' };
  }

  const normalized = normalizeUsername(usernameInput);
  const now = new Date().toISOString();
  const admin: StoredUserRecord = {
    id: window.crypto.randomUUID(),
    username: normalized,
    displayUsername: usernameInput.trim(),
    role: 'admin',
    fullName: fullName.trim() || 'Course Administrator',
    collegeName: 'Mantec College UK',
    passwordHash: await hashPasswordWithSalt(password),
    active: true,
    createdAt: now,
    lastLoginAt: now,
    progress: createDefaultProgress(fullName.trim() || 'Course Administrator', 'Mantec College UK'),
  };

  store.adminClaimed = true;
  store.users.push(admin);
  writeStore(store);

  return { ok: true, user: toPublicUser(admin), settings: store.settings };
}

export async function authenticateUser(
  usernameInput: string,
  password: string
): Promise<{ ok: true; user: PublicUser; settings: ProtectionSettings } | { ok: false; error: string }> {
  const normalized = normalizeUsername(usernameInput);
  if (!normalized || !password) {
    return { ok: false, error: 'Enter both username and password.' };
  }

  const store = readStore();
  const user = store.users.find((u) => u.username === normalized);
  if (!user) {
    return { ok: false, error: 'Invalid username or password.' };
  }

  const valid = await verifyPasswordHash(password, user.passwordHash);
  if (!valid) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  if (!user.active) {
    return { ok: false, error: 'This account has been disabled by an administrator.' };
  }

  user.lastLoginAt = new Date().toISOString();
  writeStore(store);

  return { ok: true, user: toPublicUser(user), settings: store.settings };
}

export function listAllUsers(): PublicUser[] {
  return readStore().users.map(toPublicUser);
}

export async function createManagedUser(input: {
  username: string;
  password: string;
  role: UserRole;
  fullName?: string;
  collegeName?: string;
}): Promise<{ ok: true; user: PublicUser } | { ok: false; error: string }> {
  if (!isValidUsername(input.username)) {
    return {
      ok: false,
      error: 'Username must be 3–40 characters (letters, numbers, ".", "_", or "-").',
    };
  }
  if (!isValidPassword(input.password)) {
    return { ok: false, error: 'Password must be 4–128 characters.' };
  }

  const store = readStore();
  const normalized = normalizeUsername(input.username);
  if (store.users.some((u) => u.username === normalized)) {
    return { ok: false, error: 'Username already exists.' };
  }

  const fullName = (input.fullName || '').trim();
  const collegeName = (input.collegeName || '').trim() || 'Mantec College UK';
  const record: StoredUserRecord = {
    id: window.crypto.randomUUID(),
    username: normalized,
    displayUsername: input.username.trim(),
    role: input.role === 'admin' ? 'admin' : 'learner',
    fullName,
    collegeName,
    passwordHash: await hashPasswordWithSalt(input.password),
    active: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    progress: createDefaultProgress(fullName, collegeName),
  };

  store.users.push(record);
  writeStore(store);
  return { ok: true, user: toPublicUser(record) };
}

export async function updateManagedUser(
  userId: string,
  actingAdminId: string,
  patch: { password?: string; active?: boolean }
): Promise<{ ok: true; user: PublicUser } | { ok: false; error: string }> {
  const store = readStore();
  const target = store.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, error: 'User not found.' };
  }

  if (typeof patch.active === 'boolean') {
    if (target.id === actingAdminId && !patch.active) {
      return { ok: false, error: 'You cannot disable your own active administrator account.' };
    }
    target.active = patch.active;
  }

  if (typeof patch.password === 'string' && patch.password.length > 0) {
    if (!isValidPassword(patch.password)) {
      return { ok: false, error: 'Password must be 4–128 characters.' };
    }
    target.passwordHash = await hashPasswordWithSalt(patch.password);
  }

  writeStore(store);
  return { ok: true, user: toPublicUser(target) };
}

export function deleteManagedUser(
  userId: string,
  actingAdminId: string
): { ok: true } | { ok: false; error: string } {
  const store = readStore();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return { ok: false, error: 'User not found.' };
  }
  if (store.users[idx].id === actingAdminId) {
    return { ok: false, error: 'You cannot delete your own signed-in administrator account.' };
  }
  if (store.users[idx].role === 'admin') {
    const activeAdmins = store.users.filter((u) => u.role === 'admin' && u.active).length;
    if (activeAdmins <= 1) {
      return { ok: false, error: 'At least one active administrator account must remain.' };
    }
  }
  store.users.splice(idx, 1);
  writeStore(store);
  return { ok: true };
}

export function getUserProgress(userId: string): StudyProgressState {
  const store = readStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return createDefaultProgress();
  return user.progress || createDefaultProgress(user.fullName, user.collegeName);
}

export function saveUserProgress(userId: string, nextProgress: StudyProgressState): void {
  const store = readStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return;
  user.progress = nextProgress;
  if (nextProgress.registration.fullName.trim()) {
    user.fullName = nextProgress.registration.fullName.trim();
  }
  if (nextProgress.registration.collegeName.trim()) {
    user.collegeName = nextProgress.registration.collegeName.trim();
  }
  writeStore(store);
}

/**
 * Generates a portable hashed invite token for a learner so they can log in
 * with their assigned username & password on another device without a server.
 */
export function buildStudentAccessLink(userId: string): string | null {
  const store = readStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;

  const payload = {
    u: user.displayUsername || user.username,
    h: user.passwordHash,
    n: user.fullName,
    c: user.collegeName,
    r: user.role,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  const baseUrl = window.location.href.split('?')[0].split('#')[0];
  return `${baseUrl}?invite=${encodeURIComponent(encoded)}`;
}

/**
 * Imports a hashed student invite from URL (?invite=...) into localStorage
 * so the student can sign in on any device using their simple username & password.
 */
export function importStudentInviteFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite');
    if (!invite) return null;

    const decoded = decodeURIComponent(escape(atob(invite)));
    const data = JSON.parse(decoded) as {
      u?: string;
      h?: string;
      n?: string;
      c?: string;
      r?: UserRole;
    };

    if (!data.u || !data.h || !data.h.includes(':')) return null;

    const store = readStore();
    const normalized = normalizeUsername(data.u);
    const existing = store.users.find((u) => u.username === normalized);

    if (!existing) {
      const fullName = (data.n || '').trim();
      const collegeName = (data.c || '').trim() || 'Mantec College UK';
      store.users.push({
        id: window.crypto.randomUUID(),
        username: normalized,
        displayUsername: data.u.trim(),
        role: 'learner',
        fullName,
        collegeName,
        passwordHash: data.h,
        active: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        progress: createDefaultProgress(fullName, collegeName),
      });
      store.adminClaimed = true;
      writeStore(store);
    }

    // Clean the URL without reloading
    const cleanUrl = window.location.href.split('?')[0];
    window.history.replaceState({}, document.title, cleanUrl);
    return data.u.trim();
  } catch {
    return null;
  }
}
