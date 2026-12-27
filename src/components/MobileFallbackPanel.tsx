import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, AlertTriangle, Camera, Code2, Upload } from 'lucide-react';
import { compressImageFileTo720pJpeg } from '../engine/imageCapture';
import type { CompressedFrame, SandboxConsoleItem } from '../types/bugsight';
import { LiveDemoSandbox } from './LiveDemoSandbox';

interface MobileFallbackPanelProps {
  isPreviewOverride: boolean;
  onExitPreviewOverride: () => void;
  onPhotoReady: (frame: CompressedFrame, source: 'photo') => Promise<void>;
  onSandboxWatchingChange: (watching: boolean) => void;
  sandboxProps: {
    code: string;
    onChangeCode: (next: string) => void;
    activePresetId: string | null;
    onSelectPreset: (presetId: string) => void;
    autoAnalyzeErrors: boolean;
    onToggleAutoAnalyze: () => void;
    output: SandboxConsoleItem[];
    verifiedFixed: boolean;
    isRunning: boolean;
    hasRuntimeError: boolean;
    onRunCode: () => void;
  };
}

type MobileTab = 'photo' | 'sandbox';

export function MobileFallbackPanel({
  isPreviewOverride,
  onExitPreviewOverride,
  onPhotoReady,
  onSandboxWatchingChange,
  sandboxProps,
}: MobileFallbackPanelProps) {
  const [activeTab, setActiveTab] = useState<MobileTab>('photo');
  const [photoPreview, setPhotoPreview] = useState<CompressedFrame | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onSandboxWatchingChange(
      activeTab === 'sandbox' && sandboxProps.autoAnalyzeErrors,
    );
    return () => {
      onSandboxWatchingChange(false);
    };
  }, [activeTab, sandboxProps.autoAnalyzeErrors, onSandboxWatchingChange]);

  const handleSelectedFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setPhotoError(
          'Please choose an image file (PNG, JPEG, WebP, or camera snapshot).',
        );
        return;
      }

      setPhotoError(null);
      setIsCompressingPhoto(true);
      try {
        const compressed = await compressImageFileTo720pJpeg(file);
        setPhotoPreview(compressed);
        await onPhotoReady(compressed, 'photo');
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to process selected image.';
        setPhotoError(msg);
      } finally {
        setIsCompressingPhoto(false);
      }
    },
    [onPhotoReady],
  );

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void handleSelectedFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    void handleSelectedFile(file);
  };

  return (
    <section
      aria-labelledby="mobile-fallback-heading"
      className="space-y-4 rounded-xl border border-slate-800 bg-[#111720] p-4 sm:p-5"
    >
      {/* Mobile Fallback Notice */}
      <div
        id="mobile-fallback-notice"
        className="flex flex-col gap-3 rounded-lg bg-amber-950/25 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="min-w-0">
            <h2
              id="mobile-fallback-heading"
              className="text-xs font-semibold text-amber-100 sm:text-sm"
            >
              Live 1 FPS screen capture requires a desktop browser
            </h2>
            <p className="hanging-quote mt-1 text-xs leading-relaxed text-amber-100 text-pretty">
              Mobile Fallback Mode is active. Use Photo Upload/Snap or Watch
              Built-In Sandbox below to run the exact same Gemini diagnosis,
              voice alert, and action card pipeline.
            </p>
          </div>
        </div>

        {isPreviewOverride && (
          <button
            type="button"
            onClick={onExitPreviewOverride}
            className="min-h-[32px] self-start shrink-0 whitespace-nowrap rounded-md border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 motion-reduce:transition-none cursor-pointer"
          >
            Back to Desktop Capture
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#0B0F14] p-1 sm:grid sm:grid-cols-2">
        <button
          id="mobile-mode-photo"
          type="button"
          onClick={() => setActiveTab('photo')}
          className={`flex min-h-[36px] flex-1 min-w-fit items-center justify-center gap-2 whitespace-nowrap rounded-md border px-3 py-2 text-xs font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
            activeTab === 'photo'
              ? 'border-slate-700 bg-[#161E29] text-slate-50 shadow-[0_2px_8px_rgba(2,6,23,0.65)]'
              : 'border-transparent text-slate-300 hover:text-white'
          }`}
        >
          <Camera
            className={`h-3.5 w-3.5 shrink-0 ${
              activeTab === 'photo' ? 'text-emerald-400' : 'text-slate-400'
            }`}
          />
          <span>Upload / Snap Code Photo</span>
        </button>

        <button
          id="mobile-mode-sandbox"
          type="button"
          onClick={() => setActiveTab('sandbox')}
          className={`flex min-h-[36px] flex-1 min-w-fit items-center justify-center gap-2 whitespace-nowrap rounded-md border px-3 py-2 text-xs font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
            activeTab === 'sandbox'
              ? 'border-slate-700 bg-[#161E29] text-slate-50 shadow-[0_2px_8px_rgba(2,6,23,0.65)]'
              : 'border-transparent text-slate-300 hover:text-white'
          }`}
        >
          <Code2
            className={`h-3.5 w-3.5 shrink-0 ${
              activeTab === 'sandbox' ? 'text-emerald-400' : 'text-slate-400'
            }`}
          />
          <span>Watch Built-In Sandbox</span>
        </button>
      </div>

      {/* Mode 1: Upload / Snap Code Photo */}
      {activeTab === 'photo' && (
        <div className="space-y-3">
          <input
            ref={uploadInputRef}
            id="photo-upload-input"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileInputChange}
          />
          <input
            ref={cameraInputRef}
            id="photo-camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileInputChange}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`rounded-lg p-5 text-center transition-colors motion-reduce:transition-none ${
              isDragOver
                ? 'bg-emerald-950/30 ring-1 ring-emerald-400'
                : 'bg-[#0B0F14]'
            }`}
          >
            <Upload className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2.5 text-xs font-medium text-slate-100">
              Upload a screenshot or snap a photo of a laptop or terminal screen
            </p>
            <p className="mt-1 text-xs text-slate-400 text-pretty">
              Images are automatically downscaled to ~720p JPEG and sent through
              the BugSight pipeline
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                id="upload-photo-btn"
                type="button"
                disabled={isCompressingPhoto}
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)] transition-colors hover:bg-emerald-400 disabled:opacity-50 motion-reduce:transition-none cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isCompressingPhoto ? 'Compressing...' : 'Upload Screenshot'}
                </span>
              </button>

              <button
                id="snap-photo-btn"
                type="button"
                disabled={isCompressingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#161E29] px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 motion-reduce:transition-none cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Snap Code Photo</span>
              </button>
            </div>
          </div>

          {photoError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-red-950/35 px-3.5 py-2.5 text-xs text-red-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <p className="min-w-0 leading-relaxed text-pretty">{photoError}</p>
            </div>
          )}

          {photoPreview && (
            <div className="flex items-center gap-3 rounded-lg bg-[#0B0F14] p-3">
              <img
                src={photoPreview.imageDataUrl}
                alt="Compressed code snapshot preview"
                width={96}
                height={56}
                className="aspect-video h-14 w-24 shrink-0 rounded bg-[#090D12] object-cover"
              />
              <div className="min-w-0 text-xs">
                <p className="font-medium text-slate-100">
                  Last Photo Compressed &amp; Dispatched
                </p>
                <p className="mt-0.5 font-mono mono-slashed slashed-zero text-xs text-slate-300">
                  {photoPreview.width}×{photoPreview.height} JPEG ·{' '}
                  {photoPreview.sizeKb} KB
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Watch Built-In Sandbox (reuses LiveDemoSandbox) */}
      {activeTab === 'sandbox' && (
        <LiveDemoSandbox isOpen={true} collapsible={false} {...sandboxProps} />
      )}
    </section>
  );
}
