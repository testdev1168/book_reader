import {
  calculateImportProgress,
  calculateReadProgress,
  clamp,
  deriveTitle,
  formatProgress,
  isPdfFile,
  isSupportedBookFile,
  normalizeBookText,
} from './lib/book-utils.js';
import { deleteBook, getAllBooks, getBook, putBook } from './lib/db.js';

const SETTINGS_KEY = 'book-reader-settings';
const MAX_TEXT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PDF_FILE_SIZE = 50 * 1024 * 1024;
const DEFAULT_SETTINGS = { fontSize: 20, theme: 'system' };

const elements = {
  backButton: document.querySelector('#back-button'),
  headerTitle: document.querySelector('#header-title'),
  installButton: document.querySelector('#install-button'),
  mainContent: document.querySelector('#main-content'),
  libraryView: document.querySelector('#library-view'),
  readerView: document.querySelector('#reader-view'),
  settingsView: document.querySelector('#settings-view'),
  importButton: document.querySelector('#import-button'),
  emptyImportButton: document.querySelector('#empty-import-button'),
  bookFile: document.querySelector('#book-file'),
  importStatus: document.querySelector('#import-status'),
  importProgress: document.querySelector('#import-progress'),
  importProgressBar: document.querySelector('#import-progress-bar'),
  importProgressLabel: document.querySelector('#import-progress-label'),
  importProgressValue: document.querySelector('#import-progress-value'),
  bookCount: document.querySelector('#book-count'),
  bookList: document.querySelector('#book-list'),
  emptyState: document.querySelector('#empty-state'),
  readerContent: document.querySelector('#reader-content'),
  readerPercent: document.querySelector('#reader-percent'),
  readingProgress: document.querySelector('#reading-progress'),
  decreaseFontButton: document.querySelector('#decrease-font-button'),
  increaseFontButton: document.querySelector('#increase-font-button'),
  fontSizeLabel: document.querySelector('#font-size-label'),
  fontSizeRange: document.querySelector('#font-size-range'),
  fontSizeOutput: document.querySelector('#font-size-output'),
  themeSelect: document.querySelector('#theme-select'),
  storageSummary: document.querySelector('#storage-summary'),
  bottomNav: document.querySelector('#bottom-nav'),
  navLibraryButton: document.querySelector('#nav-library-button'),
  navSettingsButton: document.querySelector('#nav-settings-button'),
  installDialog: document.querySelector('#install-dialog'),
  closeInstallDialogButton: document.querySelector('#close-install-dialog-button'),
  toast: document.querySelector('#toast'),
};

const state = {
  books: [],
  currentBook: null,
  view: 'library',
  settings: loadSettings(),
  installPrompt: null,
  scrollSaveTimer: null,
  toastTimer: null,
};

init();

async function init() {
  bindEvents();
  applySettings();
  updateInstallButton();
  registerServiceWorker();

  try {
    await refreshLibrary();
  } catch (error) {
    elements.importStatus.textContent = '책 저장소를 열지 못했습니다. 브라우저의 사이트 데이터 설정을 확인해 주세요.';
    showToast(error.message);
  }
}

function bindEvents() {
  elements.importButton.addEventListener('click', () => elements.bookFile.click());
  elements.emptyImportButton.addEventListener('click', () => elements.bookFile.click());
  elements.bookFile.addEventListener('change', () => importFiles(elements.bookFile.files));
  elements.backButton.addEventListener('click', showLibrary);
  elements.navLibraryButton.addEventListener('click', showLibrary);
  elements.navSettingsButton.addEventListener('click', showSettings);
  elements.readerContent.addEventListener('scroll', handleReaderScroll, { passive: true });
  elements.decreaseFontButton.addEventListener('click', () => changeFontSize(-1));
  elements.increaseFontButton.addEventListener('click', () => changeFontSize(1));
  elements.fontSizeRange.addEventListener('input', () => {
    updateSettings({ fontSize: Number(elements.fontSizeRange.value) });
  });
  elements.themeSelect.addEventListener('change', () => {
    updateSettings({ theme: elements.themeSelect.value });
  });
  elements.installButton.addEventListener('click', promptInstall);
  elements.closeInstallDialogButton.addEventListener('click', () => elements.installDialog.close());

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    updateInstallButton();
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    updateInstallButton();
    showToast('책 읽기 앱을 설치했습니다.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      persistCurrentBook();
    }
  });
  window.addEventListener('pagehide', persistCurrentBook);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.settings.theme === 'system') {
      applySettings();
    }
  });
}

function loadSettings() {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function sanitizeSettings(settings) {
  const fontSize = Number(settings?.fontSize);
  return {
    fontSize: clamp(Number.isFinite(fontSize) ? fontSize : DEFAULT_SETTINGS.fontSize, 16, 28),
    theme: ['system', 'light', 'dark'].includes(settings?.theme) ? settings.theme : DEFAULT_SETTINGS.theme,
  };
}

function updateSettings(patch) {
  state.settings = sanitizeSettings({ ...state.settings, ...patch });
  applySettings();
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  } catch {
    showToast('이 브라우저에는 설정을 저장할 수 없습니다.');
  }
}

function applySettings() {
  const { fontSize, theme } = state.settings;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty('--reader-font-size', `${fontSize}px`);
  elements.fontSizeLabel.textContent = `${fontSize}px`;
  elements.fontSizeRange.value = String(fontSize);
  elements.fontSizeOutput.value = `${fontSize}px`;
  elements.fontSizeOutput.textContent = `${fontSize}px`;
  elements.themeSelect.value = theme;
  elements.decreaseFontButton.disabled = fontSize <= 16;
  elements.increaseFontButton.disabled = fontSize >= 28;

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.querySelector('meta[name="theme-color"]').content = isDark ? '#111814' : '#f5f1e8';
}

function changeFontSize(amount) {
  updateSettings({ fontSize: state.settings.fontSize + amount });
}

function setView(view) {
  state.view = view;
  elements.libraryView.hidden = view !== 'library';
  elements.readerView.hidden = view !== 'reader';
  elements.settingsView.hidden = view !== 'settings';
  elements.backButton.hidden = view !== 'reader';
  elements.bottomNav.hidden = view === 'reader';

  const titles = {
    library: '내 서재',
    reader: state.currentBook?.title || '책 읽기',
    settings: '설정',
  };
  elements.headerTitle.textContent = titles[view];
  document.title = `${titles[view]} · 책 읽기`;
  updateNavigation(view);
}

function updateNavigation(activeView) {
  const buttons = [
    [elements.navLibraryButton, 'library'],
    [elements.navSettingsButton, 'settings'],
  ];
  for (const [button, view] of buttons) {
    const isActive = view === activeView;
    button.classList.toggle('active', isActive);
    if (isActive) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  }
}

async function showLibrary() {
  await persistCurrentBook();
  state.currentBook = null;
  setView('library');
  window.scrollTo(0, 0);
  await refreshLibrary();
}

async function showSettings() {
  await persistCurrentBook();
  state.currentBook = null;
  setView('settings');
  window.scrollTo(0, 0);
  renderStorageSummary();
}

async function refreshLibrary() {
  const books = await getAllBooks();
  state.books = books.sort((left, right) => {
    const leftDate = left.lastReadAt || left.updatedAt || 0;
    const rightDate = right.lastReadAt || right.updatedAt || 0;
    return rightDate - leftDate;
  });
  renderLibrary();
}

function renderLibrary() {
  const cards = state.books.map(createBookCard);
  elements.bookList.replaceChildren(...cards);
  elements.bookCount.textContent = `${state.books.length}권`;
  elements.emptyState.hidden = state.books.length > 0;
  renderStorageSummary();
}

function renderStorageSummary() {
  elements.storageSummary.textContent = `책 ${state.books.length}권을 이 기기에 저장하고 있습니다.`;
}

function createBookCard(book) {
  const card = document.createElement('article');
  card.className = 'book-card';

  const openButton = document.createElement('button');
  openButton.className = 'book-open';
  openButton.type = 'button';
  openButton.addEventListener('click', () => openBook(book.id));

  const title = document.createElement('span');
  title.className = 'book-title';
  title.textContent = book.title;

  const meta = document.createElement('span');
  meta.className = 'book-meta';
  const date = formatDate(book.lastReadAt || book.updatedAt);
  meta.textContent = `${formatProgress(book.progress)} 읽음${date ? ` · ${date}` : ''}`;

  const progress = document.createElement('span');
  progress.className = 'book-progress';
  progress.setAttribute('aria-hidden', 'true');
  const progressValue = document.createElement('span');
  progressValue.style.width = formatProgress(book.progress);
  progress.append(progressValue);

  openButton.append(title, meta, progress);

  const deleteButton = document.createElement('button');
  deleteButton.className = 'delete-book-button';
  deleteButton.type = 'button';
  deleteButton.setAttribute('aria-label', `${book.title} 삭제`);
  deleteButton.textContent = '×';
  deleteButton.addEventListener('click', () => removeBook(book));

  card.append(openButton, deleteButton);
  return card;
}

function formatDate(timestamp) {
  if (!timestamp) {
    return '';
  }
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium' }).format(new Date(timestamp));
}

async function importFiles(fileList) {
  const files = Array.from(fileList);
  if (files.length === 0) {
    return;
  }

  setImporting(true);
  elements.importStatus.textContent = '';
  let addedCount = 0;
  let completedFiles = 0;
  const errors = [];
  updateImportProgress(0, files.length, 0, '파일을 준비하는 중…');

  try {
    for (const file of files) {
      const reportProgress = (progress, label) => {
        updateImportProgress(completedFiles, files.length, progress, `${file.name} · ${label}`);
      };

      try {
        if (!isSupportedBookFile(file.name)) {
          throw new Error('TXT, MD, MARKDOWN, PDF 파일만 추가할 수 있습니다.');
        }
        const isPdf = isPdfFile(file.name);
        const maximumSize = isPdf ? MAX_PDF_FILE_SIZE : MAX_TEXT_FILE_SIZE;
        if (file.size > maximumSize) {
          throw new Error(`파일당 ${isPdf ? 50 : 10}MB까지 추가할 수 있습니다.`);
        }

        const content = normalizeBookText(await extractFileContent(file, reportProgress));
        if (!content) {
          throw new Error(isPdf
            ? 'PDF에서 글자를 찾지 못했습니다. 이미지가 선명한지 확인해 주세요.'
            : '비어 있는 파일은 추가할 수 없습니다.');
        }
        const now = Date.now();
        await putBook({
          id: createBookId(),
          title: deriveTitle(file.name),
          content,
          createdAt: now,
          updatedAt: now,
          lastReadAt: null,
          progress: 0,
          position: 0,
        });
        addedCount += 1;
      } catch (error) {
        errors.push(`${file.name}: ${getImportErrorMessage(file, error)}`);
      }

      completedFiles += 1;
      updateImportProgress(completedFiles, files.length, 0, `${completedFiles}/${files.length}개 파일 처리 완료`);
    }

    try {
      await refreshLibrary();
    } catch {
      errors.push('서재를 새로고침하지 못했습니다. 앱을 다시 열어 주세요.');
    }

    const messages = [];
    if (addedCount > 0) {
      messages.push(`${addedCount}권을 서재에 추가했습니다.`);
    }
    if (errors.length > 0) {
      messages.push(errors.join(' '));
    }
    elements.importStatus.textContent = messages.join(' ');
    updateImportProgress(files.length, files.length, 0, '파일 처리 완료');
    if (addedCount > 0) {
      showToast(`${addedCount}권을 추가했습니다.`);
    }
  } finally {
    setImporting(false);
    elements.bookFile.value = '';
  }
}

async function extractFileContent(file, onProgress) {
  const isPdf = isPdfFile(file.name);
  onProgress(0, '파일을 읽는 중…');
  const buffer = await readFileBuffer(file, (progress) => {
    onProgress(progress * (isPdf ? 0.2 : 1), '파일을 읽는 중…');
  });

  if (!isPdf) {
    return new TextDecoder('utf-8').decode(buffer);
  }

  onProgress(0.2, 'PDF를 분석하는 중…');
  const { readPdf } = await import('./lib/pdf.js');
  return readPdf(new Uint8Array(buffer), (pageNumber, totalPages) => {
    onProgress(0.2 + (pageNumber / totalPages) * 0.2, `PDF 텍스트 확인 중… ${pageNumber}/${totalPages}`);
  }, {
    ocr: true,
    onOcrProgress: (pageNumber, totalPages, stage, fraction = 1) => {
      if (stage === 'preparing') {
        onProgress(0.4, 'OCR 엔진을 준비하는 중…');
        return;
      }
      const pageRatio = stage === 'recognizing'
        ? (Math.max(0, pageNumber - 1) + clamp(fraction, 0, 1)) / totalPages
        : pageNumber / totalPages;
      onProgress(0.4 + clamp(pageRatio, 0, 1) * 0.6, `스캔 PDF 글자 인식 중… ${pageNumber}/${totalPages}`);
    },
  });
}

function readFileBuffer(file, onProgress) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(clamp(event.loaded / event.total, 0, 1));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('파일을 읽지 못했습니다.'));
    reader.onabort = () => reject(new Error('파일 읽기가 취소되었습니다.'));
    reader.onload = () => {
      onProgress(1);
      resolve(reader.result);
    };
    reader.readAsArrayBuffer(file);
  });
}

function updateImportProgress(completedFiles, totalFiles, fileProgress, label) {
  const progress = calculateImportProgress(completedFiles, totalFiles, fileProgress);
  const percentage = formatProgress(progress);
  elements.importProgress.hidden = false;
  elements.importProgressBar.value = progress;
  elements.importProgressBar.setAttribute('aria-valuetext', `${percentage} ${label}`);
  elements.importProgressLabel.textContent = label;
  elements.importProgressLabel.title = label;
  elements.importProgressValue.textContent = percentage;
}

function getImportErrorMessage(file, error) {
  if (isPdfFile(file.name) && error?.name === 'PasswordException') {
    return '암호로 보호된 PDF는 지원하지 않습니다.';
  }
  return error?.message || '파일을 처리하지 못했습니다.';
}

function setImporting(isImporting) {
  elements.importButton.disabled = isImporting;
  elements.emptyImportButton.disabled = isImporting;
  elements.bookFile.disabled = isImporting;
}

function createBookId() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function openBook(id) {
  await persistCurrentBook();
  try {
    const book = await getBook(id);
    if (!book) {
      throw new Error('책을 찾을 수 없습니다. 서재를 새로고침해 주세요.');
    }
    state.currentBook = book;
    setView('reader');
    window.scrollTo(0, 0);
    elements.readerContent.textContent = book.content;
    elements.readerContent.scrollTop = 0;
    updateReadingProgress();

    requestAnimationFrame(() => {
      if (state.currentBook?.id !== id) {
        return;
      }
      const maximumScroll = elements.readerContent.scrollHeight - elements.readerContent.clientHeight;
      const savedPosition = clamp(book.position ?? book.progress ?? 0, 0, 1);
      elements.readerContent.scrollTop = Math.max(0, maximumScroll) * savedPosition;
      updateReadingProgress();
      elements.readerContent.focus({ preventScroll: true });
    });
  } catch (error) {
    showToast(error.message);
  }
}

function handleReaderScroll() {
  if (state.view !== 'reader' || !state.currentBook) {
    return;
  }
  updateReadingProgress();
  clearTimeout(state.scrollSaveTimer);
  state.scrollSaveTimer = setTimeout(persistCurrentBook, 400);
}

function updateReadingProgress() {
  if (!state.currentBook) {
    return;
  }
  const progress = calculateReadProgress(
    elements.readerContent.scrollTop,
    elements.readerContent.clientHeight,
    elements.readerContent.scrollHeight,
  );
  state.currentBook.progress = progress;
  state.currentBook.position = progress;
  elements.readingProgress.value = progress;
  elements.readerPercent.textContent = formatProgress(progress);
}

async function persistCurrentBook() {
  clearTimeout(state.scrollSaveTimer);
  state.scrollSaveTimer = null;
  const book = state.currentBook;
  if (!book || state.view !== 'reader') {
    return;
  }

  const snapshot = { ...book, lastReadAt: Date.now() };
  try {
    await putBook(snapshot);
    if (state.currentBook?.id === book.id) {
      state.currentBook = snapshot;
    }
  } catch {
    showToast('읽기 위치를 저장하지 못했습니다.');
  }
}

async function removeBook(book) {
  if (!window.confirm(`‘${book.title}’을(를) 삭제할까요? 읽기 위치도 함께 삭제됩니다.`)) {
    return;
  }
  try {
    await deleteBook(book.id);
    await refreshLibrary();
    showToast('책을 삭제했습니다.');
  } catch (error) {
    showToast(error.message);
  }
}

async function promptInstall() {
  if (state.installPrompt) {
    state.installPrompt.prompt();
    await state.installPrompt.userChoice;
    state.installPrompt = null;
    updateInstallButton();
    return;
  }

  if (typeof elements.installDialog.showModal === 'function') {
    elements.installDialog.showModal();
  } else {
    window.alert('브라우저 메뉴에서 ‘홈 화면에 추가’를 선택해 설치할 수 있습니다.');
  }
}

function updateInstallButton() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  elements.installButton.hidden = isStandalone;
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  state.toastTimer = setTimeout(() => {
    elements.toast.hidden = true;
  }, 3500);
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  try {
    await navigator.serviceWorker.register('./service-worker.js');
  } catch (error) {
    console.error('Service worker registration failed:', error);
  }
}
