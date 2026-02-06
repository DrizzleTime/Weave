import { WEAVE_CLASS } from '@/shared/constants';
import { WordDetails, VoiceSettings, DEFAULT_VOICE_SETTINGS, BACKGROUND_MESSAGE } from '@/shared/types';
import { getSettings, addMasteredWord } from '@/shared/storage';

let tooltipElement: HTMLDivElement | null = null;
let currentWord: HTMLElement | null = null;
let isMouseOverTooltip = false;

export function initTooltip(): void {
  tooltipElement = document.createElement('div');
  tooltipElement.className = WEAVE_CLASS.TOOLTIP;
  tooltipElement.style.cssText = `
    position: fixed;
    z-index: 2147483647;
    background: white;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    padding: 12px 16px;
    min-width: 200px;
    max-width: 300px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    color: #333;
    display: none;
    pointer-events: auto;
  `;
  document.body.appendChild(tooltipElement);

  tooltipElement.addEventListener('mouseenter', () => {
    isMouseOverTooltip = true;
  });
  tooltipElement.addEventListener('mouseleave', () => {
    isMouseOverTooltip = false;
    hideTooltip();
    currentWord = null;
  });

  document.addEventListener('mouseover', handleMouseOver);
  document.addEventListener('mouseout', handleMouseOut);
  document.addEventListener('click', handleClick);
}

function handleMouseOver(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  
  if (target.classList.contains(WEAVE_CLASS.WORD)) {
    currentWord = target;
    showTooltip(target);
  }
}

function handleMouseOut(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  
  if (target.classList.contains(WEAVE_CLASS.WORD)) {
    setTimeout(() => {
      if (!isMouseOverTooltip) {
        hideTooltip();
        currentWord = null;
      }
    }, 50);
  }
}

function handleClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  
  if (target.classList.contains(WEAVE_CLASS.WORD)) {
    const english = target.getAttribute('data-english');
    if (english) {
      speakWord(english);
    }
  }
}

function getButtonStyle(isPrimary: boolean = false): string {
  const baseStyle = `
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 11px;
    cursor: pointer;
    border: none;
    transition: background-color 0.2s;
  `;
  if (isPrimary) {
    return baseStyle + `
      background-color: #52c41a;
      color: white;
    `;
  }
  return baseStyle + `
    background-color: #f0f0f0;
    color: #666;
  `;
}

function generateTooltipContent(
  english: string, 
  phonetic: string, 
  chinese: string, 
  details?: WordDetails,
  isLoading?: boolean,
  canMarkMastered: boolean = true
): string {
  const word = details?.word || english;
  const phoneticText = details?.phonetic || phonetic;
  const definition = details?.definition || chinese;
  
  const loadingIndicator = isLoading ? `
    <div style="display: flex; align-items: center; gap: 6px; color: #999; font-size: 11px; margin-bottom: 8px;">
      <span class="weave-tooltip-spinner" style="
        display: inline-block;
        width: 12px;
        height: 12px;
        border: 1.5px solid #e0e0e0;
        border-top-color: #1890ff;
        border-radius: 50%;
        animation: weave-tooltip-spin 0.8s linear infinite;
      "></span>
      <span>加载详情中...</span>
    </div>
  ` : '';
  
  return `
    <style>
      @keyframes weave-tooltip-spin {
        to { transform: rotate(360deg); }
      }
    </style>
    <div style="font-weight: 600; font-size: 16px; color: #1a1a1a; margin-bottom: 4px;">
      ${escapeHtml(word)}
      <span style="font-weight: normal; font-size: 13px; color: #666; margin-left: 8px;">
        ${escapeHtml(phoneticText)}
      </span>
    </div>
    ${details?.partOfSpeech ? `<div style="color: #1890ff; font-size: 12px; margin-bottom: 4px;">${escapeHtml(details.partOfSpeech)}</div>` : ''}
    <div style="color: #666; font-size: 13px; margin-bottom: 8px;">
      ${escapeHtml(definition)}
    </div>
    ${loadingIndicator}
    ${details?.example ? `<div style="font-size: 12px; color: #999; font-style: italic; margin-bottom: 8px;">"${escapeHtml(details.example)}"</div>` : ''}
    ${details?.contextMeaning ? `<div style="font-size: 12px; color: #52c41a; margin-bottom: 8px;">语境含义: ${escapeHtml(details.contextMeaning)}</div>` : ''}
    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px; padding-top: 8px; border-top: 1px solid #f0f0f0;">
      <span style="font-size: 11px; color: #999;">点击播放发音 🔊</span>
      ${
        canMarkMastered
          ? `<button 
              class="weave-mastered-btn" 
              data-english="${escapeHtml(english)}" 
              data-chinese="${escapeHtml(chinese)}"
              style="${getButtonStyle(true)}"
            >
              ✓ 已学会
            </button>`
          : ''
      }
    </div>
  `;
}

function showTooltip(wordElement: HTMLElement): void {
  if (!tooltipElement) return;

  const isSentenceWord = wordElement.getAttribute('data-weave-origin') === 'sentence';

  const chinese = wordElement.getAttribute('data-chinese') || '';
  const english = wordElement.getAttribute('data-english') || '';
  const phonetic = wordElement.getAttribute('data-phonetic') || '';
  const context = isSentenceWord ? (wordElement.getAttribute('data-context') || '') : chinese;
  
  const cachedPartOfSpeech = wordElement.getAttribute('data-pos') || '';
  const cachedDefinition = wordElement.getAttribute('data-def') || '';
  const cachedExample = wordElement.getAttribute('data-example') || '';

  const hasCachedDetails = cachedPartOfSpeech || cachedDefinition || cachedExample;
  const cachedDetails: WordDetails | undefined = hasCachedDetails ? {
    word: english,
    phonetic: phonetic,
    partOfSpeech: cachedPartOfSpeech,
    definition: cachedDefinition || chinese,
    example: cachedExample,
    contextMeaning: '',
  } : undefined;

  tooltipElement.innerHTML = generateTooltipContent(english, phonetic, chinese, cachedDetails, !hasCachedDetails, !isSentenceWord);

  bindMasteredButtonEvent();

  const rect = wordElement.getBoundingClientRect();
  
  let left = rect.left + (rect.width - 200) / 2;
  let top = rect.bottom + 8;

  if (left < 10) left = 10;
  if (left + 200 > window.innerWidth - 10) {
    left = window.innerWidth - 210;
  }
  if (top + 100 > window.innerHeight) {
    top = rect.top - 100;
  }

  tooltipElement.style.left = `${left}px`;
  tooltipElement.style.top = `${top}px`;
  tooltipElement.style.display = 'block';

  if (!hasCachedDetails) {
    fetchWordDetails(english, context);
  }
}

function bindMasteredButtonEvent(): void {
  if (!tooltipElement) return;
  
  const btn = tooltipElement.querySelector('.weave-mastered-btn') as HTMLButtonElement;
  if (!btn) return;
  
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    
    const english = btn.getAttribute('data-english') || '';
    const chinese = btn.getAttribute('data-chinese') || '';
    
    if (!english) return;
    
    try {
      await addMasteredWord({ english, chinese });
      
      restoreWordToChinese(english, chinese);
      
      btn.textContent = '✓ 已标记';
      btn.style.backgroundColor = '#d9d9d9';
      btn.style.cursor = 'default';
      btn.disabled = true;
      
      setTimeout(() => {
        hideTooltip();
        currentWord = null;
      }, 500);
    } catch (error) {
      console.error('Failed to mark word as mastered:', error);
    }
  });
}

function restoreWordToChinese(english: string, chinese: string): void {
  const words = document.querySelectorAll(`.${WEAVE_CLASS.WORD}`);
  
  for (const word of words) {
    const wordEnglish = word.getAttribute('data-english');
    if (wordEnglish?.toLowerCase() === english.toLowerCase()) {
      const textNode = document.createTextNode(chinese);
      word.parentNode?.replaceChild(textNode, word);
    }
  }
}

function hideTooltip(): void {
  if (tooltipElement) {
    tooltipElement.style.display = 'none';
  }
}

async function fetchWordDetails(english: string, context: string): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE.GET_WORD_DETAILS,
      payload: { word: english, context },
    }) as WordDetails | null;

    if (response && tooltipElement && currentWord?.getAttribute('data-english') === english) {
      const phonetic = currentWord.getAttribute('data-phonetic') || '';
      const chinese = currentWord.getAttribute('data-chinese') || '';
      const canMarkMastered = currentWord.getAttribute('data-weave-origin') !== 'sentence';
      tooltipElement.innerHTML = generateTooltipContent(english, phonetic, chinese, response, false, canMarkMastered);
      bindMasteredButtonEvent();
    }
  } catch (error) {
    console.error('Failed to fetch word details:', error);
  }
}

async function speakWord(word: string): Promise<void> {
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    
    let voiceSettings: VoiceSettings = DEFAULT_VOICE_SETTINGS;
    try {
      const settings = await getSettings();
      if (settings.voice) {
        voiceSettings = { ...DEFAULT_VOICE_SETTINGS, ...settings.voice };
      }
    } catch (error) {
      console.error('Failed to get voice settings:', error);
    }
    
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = voiceSettings.lang;
    utterance.rate = voiceSettings.rate;
    utterance.pitch = voiceSettings.pitch;
    
    if (voiceSettings.voiceName) {
      const voices = speechSynthesis.getVoices();
      const selectedVoice = voices.find(v => v.name === voiceSettings.voiceName);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }
    
    speechSynthesis.speak(utterance);
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
