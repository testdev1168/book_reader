export default function PreviewPane({
  beforeUrl,
  afterUrls,
  loading,
  page,
  numPages,
  onPageChange,
  splitMode,
  splitPosition,
  disabled,
}) {
  const go = (delta) => {
    const next = Math.min(numPages, Math.max(1, page + delta));
    onPageChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => go(-1)}
          disabled={disabled || page <= 1}
          className="rounded-md border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30"
          title="이전 페이지 미리보기"
        >
          ← 이전
        </button>
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input
            type="number"
            min={1}
            max={numPages}
            value={page}
            disabled={disabled}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (n >= 1 && n <= numPages) onPageChange(n);
            }}
            className="w-16 rounded-md border border-gray-300 dark:border-gray-600 bg-transparent px-2 py-1 text-center focus:border-blue-500 focus:outline-none disabled:opacity-40"
            title="미리볼 페이지 번호를 입력하세요"
          />
          <span>/ {numPages} 페이지</span>
        </div>
        <button
          onClick={() => go(1)}
          disabled={disabled || page >= numPages}
          className="rounded-md border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30"
          title="다음 페이지 미리보기"
        >
          다음 →
        </button>
        {loading && <span className="ml-2 text-xs text-blue-500 animate-pulse">미리보기 생성 중…</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-gray-600 dark:text-gray-400">Before (원본)</h3>
          <div className="relative inline-block max-w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white overflow-hidden">
            {beforeUrl ? (
              <>
                <img src={beforeUrl} alt="원본 페이지" className="block max-w-full h-auto" />
                {splitMode === 'two' && (
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 border-l-2 border-dashed border-red-500"
                    style={{ left: `${splitPosition}%` }}
                    title="이 선을 기준으로 좌우가 나뉩니다"
                  >
                    <span className="absolute -top-0 left-1 text-[10px] font-bold text-red-500 bg-white/80 dark:bg-gray-900/80 px-1 rounded">
                      분할선
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-64 w-full min-w-[280px] items-center justify-center text-sm text-gray-400">
                PDF를 업로드하면 여기에 원본이 표시됩니다
              </div>
            )}
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-gray-600 dark:text-gray-400">
            After (변환 결과){splitMode === 'two' && afterUrls.length === 2 ? ' - 좌 / 우' : ''}
          </h3>
          <div className="flex gap-2 items-start">
            {afterUrls.length > 0 ? (
              afterUrls.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt={`변환 결과 ${i + 1}`}
                  className="block max-w-full h-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white"
                  style={{ width: afterUrls.length > 1 ? 'calc(50% - 4px)' : '100%' }}
                />
              ))
            ) : (
              <div className="flex h-64 w-full items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-400">
                옵션이 적용된 결과가 여기에 표시됩니다
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
