import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { message } from 'antd';
import {
  CacheEntry,
  addStudyWordList,
  clearLearnedWords,
  clearMasteredWords,
  clearTranslationCache,
  deleteCustomWord,
  deleteStudyWordList,
  getMasteredWords,
  getSettings,
  getStudyWordLists,
  getTranslationCache,
  getWordbook,
  parseWordListFromText,
  parseWordListWithTranslations,
  removeMasteredWord,
  setActiveWordList,
  updateStudyWordList,
  upsertCustomWord,
} from '@/shared/storage';
import { BACKGROUND_MESSAGE, BatchTranslateResponse, StudyWordEntry, StudyWordList, UserSettings } from '@/shared/types';
import { CustomRow, LearnedRow, MasteredRow } from '@/options/components/wordbook/types';

type TranslateProgress = { current: number; total: number };

type ImportFormat = 'english' | 'bilingual';

function buildEditWordsText(list: StudyWordList): string {
  return list.words
    .map((entry) => {
      if (entry.chinese.length > 0) {
        return `${entry.english}: ${entry.chinese.join(', ')}`;
      }
      return entry.english;
    })
    .join('\n');
}

export function useWordbookPage() {
  const [loading, setLoading] = useState(true);
  const [learned, setLearned] = useState<LearnedRow[]>([]);
  const [custom, setCustom] = useState<CustomRow[]>([]);
  const [mastered, setMastered] = useState<MasteredRow[]>([]);
  const [cache, setCache] = useState<Record<string, CacheEntry>>({});

  const [customChinese, setCustomChinese] = useState('');
  const [customEnglish, setCustomEnglish] = useState('');
  const [customPhonetic, setCustomPhonetic] = useState('');

  const [searchKeyword, setSearchKeyword] = useState('');

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [studyWordLists, setStudyWordLists] = useState<StudyWordList[]>([]);

  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importText, setImportText] = useState('');
  const [importName, setImportName] = useState('');
  const [importFormat, setImportFormat] = useState<ImportFormat>('english');

  const [editingList, setEditingList] = useState<StudyWordList | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editWords, setEditWords] = useState('');

  const [translating, setTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState<TranslateProgress | null>(null);

  const [viewingList, setViewingList] = useState<StudyWordList | null>(null);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [viewSearchKeyword, setViewSearchKeyword] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);

    const [wordbook, cacheData, masteredData, wordListsData, settingsData] = await Promise.all([
      getWordbook(),
      getTranslationCache(),
      getMasteredWords(),
      getStudyWordLists(),
      getSettings(),
    ]);

    setLearned(
      Object.values(wordbook.learned)
        .map((item) => ({ ...item }))
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    );

    setCustom(
      Object.values(wordbook.custom)
        .map((item) => ({ ...item }))
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );

    setMastered(
      Object.entries(masteredData)
        .map(([key, item]) => ({ key, ...item }))
        .sort((a, b) => b.masteredAt - a.masteredAt)
    );

    setCache(cacheData);
    setStudyWordLists(wordListsData);
    setSettings(settingsData);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const keyword = searchKeyword.toLowerCase().trim();

  const filteredLearned = useMemo(() => {
    if (!keyword) return learned;
    return learned.filter(
      (row) =>
        row.chinese.toLowerCase().includes(keyword) ||
        row.english.toLowerCase().includes(keyword) ||
        row.phonetic.toLowerCase().includes(keyword)
    );
  }, [learned, keyword]);

  const filteredMastered = useMemo(() => {
    if (!keyword) return mastered;
    return mastered.filter((row) => row.chinese.toLowerCase().includes(keyword) || row.english.toLowerCase().includes(keyword));
  }, [mastered, keyword]);

  const filteredCustom = useMemo(() => {
    if (!keyword) return custom;
    return custom.filter(
      (row) =>
        row.chinese.toLowerCase().includes(keyword) ||
        row.english.toLowerCase().includes(keyword) ||
        row.phonetic.toLowerCase().includes(keyword)
    );
  }, [custom, keyword]);

  const cacheSummary = useMemo(() => {
    const entries = Object.values(cache);
    return {
      count: entries.length,
      latest: entries.reduce((max, entry) => Math.max(max, entry.timestamp), 0),
    };
  }, [cache]);

  const filteredViewWords = useMemo(() => {
    if (!viewingList) return [];

    const viewKeyword = viewSearchKeyword.toLowerCase().trim();
    if (!viewKeyword) return viewingList.words;

    return viewingList.words.filter(
      (entry) =>
        entry.english.toLowerCase().includes(viewKeyword) ||
        entry.chinese.some((value) => value.toLowerCase().includes(viewKeyword)) ||
        (entry.phonetic && entry.phonetic.toLowerCase().includes(viewKeyword))
    );
  }, [viewingList, viewSearchKeyword]);

  const openImportModal = useCallback(() => {
    setImportModalVisible(true);
  }, []);

  const closeImportModal = useCallback(() => {
    setImportModalVisible(false);
    setImportText('');
    setImportName('');
    setImportFormat('english');
  }, []);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileImport = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setImportText(content);
      const fileName = file.name.replace(/\.[^.]+$/, '');
      setImportName(fileName);
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const saveCustom = useCallback(async () => {
    const chinese = customChinese.trim();
    const english = customEnglish.trim();
    const phonetic = customPhonetic.trim();

    if (!chinese || !english) {
      message.warning('请填写中文与英文');
      return;
    }

    await upsertCustomWord({ chinese, english, phonetic });
    message.success('已保存（同名中文会覆盖）');
    setCustomChinese('');
    setCustomEnglish('');
    setCustomPhonetic('');
    await load();
  }, [customChinese, customEnglish, customPhonetic, load]);

  const removeCustom = useCallback(
    async (chinese: string) => {
      await deleteCustomWord(chinese);
      message.success('已删除');
      await load();
    },
    [load]
  );

  const clearCache = useCallback(async () => {
    await clearTranslationCache();
    message.success('已清空缓存');
    await load();
  }, [load]);

  const clearLearned = useCallback(async () => {
    await clearLearnedWords();
    message.success('已清空出现记录');
    await load();
  }, [load]);

  const removeMastered = useCallback(
    async (english: string) => {
      await removeMasteredWord(english);
      message.success('已移除');
      await load();
    },
    [load]
  );

  const clearAllMastered = useCallback(async () => {
    await clearMasteredWords();
    message.success('已清空已学会词库');
    await load();
  }, [load]);

  const handleImportWordList = useCallback(async () => {
    const name = importName.trim();
    if (!name) {
      message.error('请输入词库名称');
      return;
    }

    let entries: StudyWordEntry[];

    if (importFormat === 'bilingual') {
      entries = parseWordListWithTranslations(importText);
      if (entries.length === 0) {
        message.error('请输入至少一个有效的中英对照词条');
        return;
      }
    } else {
      const englishWords = parseWordListFromText(importText);
      if (englishWords.length === 0) {
        message.error('请输入至少一个有效单词');
        return;
      }
      entries = englishWords.map((english) => ({ english, chinese: [], phonetic: undefined }));
    }

    try {
      const newList = await addStudyWordList(name, entries, 'local');
      setStudyWordLists((prev) => [...prev, newList]);
      closeImportModal();

      const untranslatedCount = entries.filter((entry) => entry.chinese.length === 0).length;
      if (untranslatedCount > 0) {
        message.success(`成功导入词库「${name}」，共 ${entries.length} 个单词。其中 ${untranslatedCount} 个待翻译`);
      } else {
        message.success(`成功导入词库「${name}」，共 ${entries.length} 个单词`);
      }
    } catch (error) {
      message.error('导入失败: ' + String(error));
    }
  }, [importName, importFormat, importText, closeImportModal]);

  const handleTranslateWordList = useCallback(
    async (listId: string) => {
      const list = studyWordLists.find((item) => item.id === listId);
      if (!list) return;

      const untranslatedWords = list.words.filter((entry) => entry.chinese.length === 0).map((entry) => entry.english);
      if (untranslatedWords.length === 0) {
        message.info('该词库所有单词已有翻译');
        return;
      }

      setTranslating(true);
      setTranslateProgress({ current: 0, total: untranslatedWords.length });

      const batchSize = 10;
      let translatedCount = 0;
      let successCount = 0;

      try {
        for (let index = 0; index < untranslatedWords.length; index += batchSize) {
          const batch = untranslatedWords.slice(index, index + batchSize);
          const response = (await chrome.runtime.sendMessage({
            type: BACKGROUND_MESSAGE.BATCH_TRANSLATE_WORDS,
            payload: { words: batch, listId },
          })) as BatchTranslateResponse;

          if (response.error) {
            console.error('Batch translate error:', response.error);
          } else {
            successCount += response.entries.filter((entry) => entry.chinese.length > 0).length;
          }

          translatedCount += batch.length;
          setTranslateProgress({ current: translatedCount, total: untranslatedWords.length });
        }

        message.success(`成功翻译 ${successCount} 个单词`);
        await load();
      } catch (error) {
        message.error('翻译失败: ' + String(error));
      } finally {
        setTranslating(false);
        setTranslateProgress(null);
      }
    },
    [studyWordLists, load]
  );

  const handleDeleteWordList = useCallback(
    async (id: string) => {
      try {
        await deleteStudyWordList(id);
        setStudyWordLists((prev) => prev.filter((list) => list.id !== id));
        setSettings((prev) => {
          if (!prev) return prev;
          if (prev.activeWordListId !== id) return prev;
          return { ...prev, activeWordListId: undefined };
        });
        message.success('词库已删除');
      } catch (error) {
        message.error('删除失败: ' + String(error));
      }
    },
    []
  );

  const handleActivateWordList = useCallback(
    async (id: string | undefined) => {
      if (!settings) return;

      try {
        await setActiveWordList(id);
        setSettings({ ...settings, activeWordListId: id });
        message.success(id ? '已激活词库' : '已取消激活');
      } catch (error) {
        message.error('操作失败: ' + String(error));
      }
    },
    [settings]
  );

  const handleEditWordList = useCallback((list: StudyWordList) => {
    setEditingList(list);
    setEditName(list.name);
    setEditWords(buildEditWordsText(list));
    setEditModalVisible(true);
  }, []);

  const closeEditModal = useCallback(() => {
    setEditModalVisible(false);
    setEditingList(null);
  }, []);

  const handleSaveEditWordList = useCallback(async () => {
    if (!editingList) return;

    const name = editName.trim();
    const entries = parseWordListWithTranslations(editWords);

    if (!name) {
      message.error('请输入词库名称');
      return;
    }
    if (entries.length === 0) {
      message.error('请保留至少一个有效单词');
      return;
    }

    try {
      await updateStudyWordList(editingList.id, { name, words: entries });
      setStudyWordLists((prev) =>
        prev.map((list) =>
          list.id === editingList.id ? { ...list, name, words: entries, updatedAt: Date.now() } : list
        )
      );
      closeEditModal();
      message.success('词库已更新');
    } catch (error) {
      message.error('更新失败: ' + String(error));
    }
  }, [editingList, editName, editWords, closeEditModal]);

  const handleViewWordList = useCallback((list: StudyWordList) => {
    setViewingList(list);
    setViewSearchKeyword('');
    setViewModalVisible(true);
  }, []);

  const closeViewModal = useCallback(() => {
    setViewModalVisible(false);
    setViewingList(null);
    setViewSearchKeyword('');
  }, []);

  return {
    loading,
    learned,
    custom,
    mastered,
    cacheSummary,
    filteredLearned,
    filteredMastered,
    filteredCustom,
    searchKeyword,
    setSearchKeyword,

    customChinese,
    customEnglish,
    customPhonetic,
    setCustomChinese,
    setCustomEnglish,
    setCustomPhonetic,

    settings,
    studyWordLists,

    importModalVisible,
    importName,
    importText,
    importFormat,
    setImportName,
    setImportText,
    setImportFormat,

    editModalVisible,
    editName,
    editWords,
    setEditName,
    setEditWords,

    translating,
    translateProgress,

    viewModalVisible,
    viewingList,
    viewSearchKeyword,
    filteredViewWords,
    setViewSearchKeyword,

    fileInputRef,

    load,
    saveCustom,
    removeCustom,
    clearCache,
    clearLearned,
    removeMastered,
    clearAllMastered,

    openImportModal,
    closeImportModal,
    openFilePicker,
    handleFileImport,
    handleImportWordList,

    handleTranslateWordList,
    handleDeleteWordList,
    handleActivateWordList,
    handleEditWordList,
    closeEditModal,
    handleSaveEditWordList,

    handleViewWordList,
    closeViewModal,
  };
}
