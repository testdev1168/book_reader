import { useRef, useState } from 'react';

export default function UploadZone({ onFile, fileName, numPages, onReset }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (file && file.type === 'application/pdf') {
      onFile(file);
    } else if (file) {
      alert('PDF 파일만 업로드할 수 있습니다.');
    }
  };

  if (fileName) {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-200" title={fileName}>
              {fileName}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">총 {numPages}페이지</p>
          </div>
          <button
            onClick={onReset}
            className="shrink-0 rounded-md px-2 py-1 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-gray-700"
            title="다른 PDF 파일을 열려면 클릭하세요"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
        dragging
          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
          : 'border-gray-300 dark:border-gray-600 hover:border-blue-400 dark:hover:border-blue-500'
      }`}
      title="PDF 파일을 드래그하거나 클릭해서 선택하세요. 파일은 외부로 전송되지 않습니다."
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="text-3xl mb-2">📄</div>
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
        PDF를 여기로 드래그하세요
      </p>
      <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
        또는 클릭해서 파일 선택 · 모든 처리는 브라우저 내에서만 이루어집니다
      </p>
    </div>
  );
}
