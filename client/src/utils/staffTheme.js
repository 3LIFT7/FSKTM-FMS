export const STAFF_THEME_STORAGE_KEY = 'fsktm_staff_dark_mode';

/**
 * Reads the persisted staff dark mode preference safely, defaulting to light mode.
 */
export function readStaffDarkModePreference(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    return storage?.getItem(STAFF_THEME_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}
