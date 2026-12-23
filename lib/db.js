const DATABASE_NAME = 'book-reader';
const DATABASE_VERSION = 1;
const BOOK_STORE = 'books';

let databasePromise;

export function openDatabase() {
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(BOOK_STORE)) {
        const store = database.createObjectStore(BOOK_STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('다른 탭에서 책 저장소를 사용 중입니다. 다른 탭을 닫은 후 다시 시도해 주세요.'));
  });

  return databasePromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function completeTransaction(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('저장소 작업이 취소되었습니다.'));
  });
}

export async function getAllBooks() {
  const database = await openDatabase();
  const transaction = database.transaction(BOOK_STORE, 'readonly');
  return requestResult(transaction.objectStore(BOOK_STORE).getAll());
}

export async function getBook(id) {
  const database = await openDatabase();
  const transaction = database.transaction(BOOK_STORE, 'readonly');
  return requestResult(transaction.objectStore(BOOK_STORE).get(id));
}

export async function putBook(book) {
  const database = await openDatabase();
  const transaction = database.transaction(BOOK_STORE, 'readwrite');
  transaction.objectStore(BOOK_STORE).put(book);
  await completeTransaction(transaction);
}

export async function deleteBook(id) {
  const database = await openDatabase();
  const transaction = database.transaction(BOOK_STORE, 'readwrite');
  transaction.objectStore(BOOK_STORE).delete(id);
  await completeTransaction(transaction);
}
