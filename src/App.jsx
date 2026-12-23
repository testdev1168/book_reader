import { useCallback, useEffect, useRef, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import PreviewPane from './components/PreviewPane';
import { closePdf, loadPdf } from './lib/pdf';
import { processPage } from './lib/pipeline';
import { releaseCanvas } from './lib/image';
import { createExporter, downloadBlob } from './lib/exporter';
import { parsePageRange } from './lib/pageRange';

const DEFAULT_SETTINGS = {
  trimEnabled: true,
  threshold: 200,
  padding: 10,
  splitMode: 'none',
  splitPosition: 50,
  grayscale: false,
  contrast: 100,
  sharpness: 0,
  jpegQuality: 85,
  outputWidth: '1080',
};

const yieldToUI = () => new Promise((resolve) => setTimeout(resolve, 0));

export default function App() {
  const [dark, setDark] = useState(true);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [fileName, setFileName] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [pageRange, setPageRange] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const [beforeUrl, setBeforeUrl] = useState('');
  const [afterUrls, setAfterUrls] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [processing, setProcessing] = useState(null);
  const [loadError, setLoadError] = useState('');
  const docRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const handleFile = useCallback(async (file) => {
    setLoadError('');
    try {
      const doc = await loadPdf(file);
      if (docRef.current) await closePdf(docRef.current);
      docRef.current = doc;
      setPdfDoc(doc);
      setFileName(file.name);
      setNumPages(doc.numPages);
      setPreviewPage(1);
      setPageRange('');
    } catch (e) {
      console.error(e);
      setLoadError('PDF를 열 수 없습니다. 파일이 손상되었거나 암호로 보호되어 있을 수 있습니다.');
    }
  }, []);

  const handleReset = useCallback(async () => {
    if (docRef.current) await closePdf(docRef.current);
    docRef.current = null;
    setPdfDoc(null);
    setFileName('');
    setNumPages(0);
    setBeforeUrl('');
    setAfterUrls([]);
    setPageRange('');
    setPreviewPage(1);
  }, []);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    setPreviewLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { beforeCanvas, afterCanvases } = await processPage(
          pdfDoc,
          previewPage,
          settings,
          'preview'
        );
        if (cancelled) {
          releaseCanvas(beforeCanvas);
          afterCanvases.forEach(releaseCanvas);
          return;
        }
        setBeforeUrl(beforeCanvas ? beforeCanvas.toDataURL('image/jpeg', 0.85) : '');
        setAfterUrls(afterCanvases.map((c) => c.toDataURL('image/jpeg', 0.85)));
        releaseCanvas(beforeCanvas);
        afterCanvases.forEach(releaseCanvas);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pdfDoc, previewPage, settings]);

  const handleExport = async () => {
    if (!pdfDoc || processing) return;
    const pages = parsePageRange(pageRange, numPages);
    if (pages.length === 0) {
      alert('변환할 페이지가 없습니다. 페이지 범위를 확인해 주세요.');
      return;
    }

    setProcessing({ current: 0, total: pages.length, progress: 0 });
    try {
      const exporter = await createExporter();
      for (let i = 0; i < pages.length; i++) {
        const { afterCanvases } = await processPage(pdfDoc, pages[i], settings, 'export');
        for (const canvas of afterCanvases) {
          await exporter.addCanvas(canvas, settings.jpegQuality / 100);
          releaseCanvas(canvas);
        }
        setProcessing({
          current: i + 1,
          total: pages.length,
          progress: Math.round(((i + 1) / pages.length) * 100),
        });
        await yieldToUI();
      }
      const bytes = await exporter.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const baseName = fileName.replace(/\.pdf$/i, '');
      downloadBlob(blob, `${baseName}_mobile.pdf`);
    } catch (e) {
      console.error(e);
      alert(`변환 중 오류가 발생했습니다: ${e.message}`);
    } finally {
      setProcessing(null);
    }
  };

  const isBusy = !!processing;

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <header className="sticky top-0 z-10 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <h1 className="text-lg font-bold">
            📚 Book Reader <span className="text-sm font-normal text-gray-400">PDF 모바일 최적화</span>
          </h1>
          <button
            onClick={() => setDark(!dark)}
            className="rounded-md border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-700"
            title="다크/라이트 모드를 전환합니다"
          >
            {dark ? '☀️ 라이트' : '🌙 다크'}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[360px_1fr]">
        <aside>
          <ControlPanel
            settings={settings}
            onChange={setSettings}
            onFile={handleFile}
            fileName={fileName}
            numPages={numPages}
            onReset={handleReset}
            pageRange={pageRange}
            onPageRangeChange={setPageRange}
            disabled={!pdfDoc || isBusy}
          />
          {loadError && <p className="mt-3 text-sm text-red-500">{loadError}</p>}
        </aside>

        <section className="space-y-4">
          <PreviewPane
            beforeUrl={beforeUrl}
            afterUrls={afterUrls}
            loading={previewLoading}
            page={previewPage}
            numPages={numPages || 1}
            onPageChange={setPreviewPage}
            splitMode={settings.splitMode}
            splitPosition={settings.splitPosition}
            disabled={!pdfDoc || isBusy}
          />

          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 space-y-3">
            <button
              onClick={handleExport}
              disabled={!pdfDoc || isBusy}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-base font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              title="설정한 옵션으로 PDF를 변환하고 다운로드합니다. 모든 처리는 이 브라우저에서만 이루어집니다."
            >
              {isBusy ? '변환 중…' : '⚡ 변환 및 PDF 다운로드'}
            </button>

            {processing && (
              <div>
                <div className="mb-1 flex justify-between text-xs text-gray-500 dark:text-gray-400">
                  <span>
                    {processing.current} / {processing.total} 페이지 처리 중
                  </span>
                  <span>{processing.progress}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-200"
                    style={{ width: `${processing.progress}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
                  대용량 PDF는 시간이 걸릴 수 있습니다. 창을 닫지 마세요.
                </p>
              </div>
            )}

            {!pdfDoc && (
              <p className="text-center text-xs text-gray-400 dark:text-gray-500">
                좌측에서 PDF를 업로드한 뒤 옵션을 조정하고 미리보기로 확인하세요.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
