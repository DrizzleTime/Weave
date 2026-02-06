import { CONTENT_MESSAGE, UserSettings } from '@/shared/types';

type SaveOption = {
  save?: (next: UserSettings) => Promise<void>;
};

export function useSettingsNotify(
  settings: UserSettings | null,
  setSettings: (next: UserSettings) => void
) {
  const notifyActiveTab = async (nextSettings: UserSettings): Promise<void> => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    chrome.tabs.sendMessage(tab.id, {
      type: CONTENT_MESSAGE.SETTINGS_UPDATED,
      payload: nextSettings,
    });
  };

  const updateSettings = async (
    updates: Partial<UserSettings>,
    options?: SaveOption
  ): Promise<UserSettings | null> => {
    if (!settings) return null;

    const nextSettings = { ...settings, ...updates };
    setSettings(nextSettings);

    if (options?.save) {
      await options.save(nextSettings);
    }

    await notifyActiveTab(nextSettings);
    return nextSettings;
  };

  return {
    updateSettings,
    notifyActiveTab,
  };
}
