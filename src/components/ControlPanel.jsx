import Slider from './Slider';
import UploadZone from './UploadZone';

function Section({ title, children }) {
  return (
    <section className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-4">
      <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer" title={description}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-blue-500 cursor-pointer"
      />
      <span>
        <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
        {description && (
          <span className="block mt-0.5 text-xs text-gray-400 dark:text-gray-500">{description}</span>
        )}
      </span>
    </label>
  );
}

export default function ControlPanel({
  settings,
  onChange,
  onFile,
  fileName,
  numPages,
  onReset,
  pageRange,
  onPageRangeChange,
  disabled,
}) {
  const set = (key) => (value) => onChange({ ...settings, [key]: value });

  return (
    <div className="space-y-4">
      <UploadZone onFile={onFile} fileName={fileName} numPages={numPages} onReset={onReset} />

      <Section title="페이지 범위">
        <input
          type="text"
          value={pageRange}
          onChange={(e) => onPageRangeChange(e.target.value)}
          placeholder={`비우면 전체 (예: 1-10, 15)`}
          disabled={disabled}
          className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-transparent px-3 py-2 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:border-blue-500 focus:outline-none disabled:opacity-40"
          title="변환할 페이지를 지정하세요. 예: 1-10, 15, 20-30. 비워 두면 전체 페이지를 변환합니다."
        />
        <p className="text-xs text-gray-400 dark:text-gray-500">
          변환할 페이지 지정 (예: 1-10, 15). 비우면 전체 페이지
        </p>
      </Section>

      <Section title="✂️ 여백 제거 (Auto Trim)">
        <Toggle
          label="자동 여백 제거"
          description="페이지 가장자리의 흰 여백을 감지해서 잘라냅니다"
          checked={settings.trimEnabled}
          onChange={set('trimEnabled')}
        />
        <Slider
          label="밝기 임계값"
          description="이 값보다 어두운 픽셀을 본문으로 인식합니다 (높을수록 더 많이 잘라냄)"
          min={100}
          max={250}
          value={settings.threshold}
          onChange={set('threshold')}
          disabled={!settings.trimEnabled || disabled}
        />
        <Slider
          label="여백 패딩"
          description="잘라낸 뒤 본문 주변에 남길 여백입니다"
          min={0}
          max={50}
          value={settings.padding}
          onChange={set('padding')}
          unit="px"
          disabled={!settings.trimEnabled || disabled}
        />
      </Section>

      <Section title="📖 2단 편집 분할">
        <div className="space-y-2">
          {[
            { value: 'none', label: '분할 안 함 (1단)' },
            { value: 'two', label: '좌우 2단 분할 (2페이지로 분리)' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 cursor-pointer" title={opt.label}>
              <input
                type="radio"
                name="splitMode"
                checked={settings.splitMode === opt.value}
                onChange={() => set('splitMode')(opt.value)}
                className="h-4 w-4 accent-blue-500 cursor-pointer"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">{opt.label}</span>
            </label>
          ))}
        </div>
        <Slider
          label="분할 기준선 위치"
          description="좌우를 나누는 세로선의 위치입니다. 미리보기에서 빨간 점선으로 확인하세요"
          min={30}
          max={70}
          value={settings.splitPosition}
          onChange={set('splitPosition')}
          unit="%"
          disabled={settings.splitMode !== 'two' || disabled}
        />
      </Section>

      <Section title="🎨 화질 보정">
        <Toggle
          label="그레이스케일 (흑백)"
          description="컬러를 제거해 용량을 줄이고 눈 피로를 줄입니다"
          checked={settings.grayscale}
          onChange={set('grayscale')}
        />
        <Slider
          label="대비 (Contrast)"
          description="흐릿한 글씨를 또렷하게 합니다 (100이 원본)"
          min={50}
          max={200}
          value={settings.contrast}
          onChange={set('contrast')}
          unit="%"
          disabled={disabled}
        />
        <Slider
          label="선명도 (Sharpness)"
          description="글씨 테두리를 선명하게 보정합니다 (0이 원본)"
          min={0}
          max={100}
          value={settings.sharpness}
          onChange={set('sharpness')}
          disabled={disabled}
        />
        <Slider
          label="JPEG 화질"
          description="낮출수록 파일 용량이 줄어듭니다 (권장: 80~90)"
          min={50}
          max={100}
          value={settings.jpegQuality}
          onChange={set('jpegQuality')}
          unit="%"
          disabled={disabled}
        />
      </Section>

      <Section title="📐 출력 해상도">
        <div className="space-y-2">
          {[
            { value: 'original', label: '원본 유지 (고해상도)' },
            { value: '1080', label: '모바일 표준 (폭 1080px)' },
            { value: '1440', label: '고화질 (폭 1440px)' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 cursor-pointer" title={opt.label}>
              <input
                type="radio"
                name="outputWidth"
                checked={settings.outputWidth === opt.value}
                onChange={() => set('outputWidth')(opt.value)}
                className="h-4 w-4 accent-blue-500 cursor-pointer"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">{opt.label}</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-gray-400 dark:text-gray-500">
          2단 분할 시 각 페이지가 이 폭에 맞춰집니다
        </p>
      </Section>
    </div>
  );
}
