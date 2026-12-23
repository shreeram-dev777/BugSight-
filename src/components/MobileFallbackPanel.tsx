import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertTriangle, Camera, Code2, Upload } from 'lucide-react';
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
    srcDoc: string;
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
      className="space-y-4 rounded-xl border border-white/[0.08] bg-[#111720] p-4 sm:p-5"
    >
      {/* Mobile Fallback Notice */}
      <div
        id="mobile-fallback-notice"
        className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-3"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <h2
              id="mobile-fallback-heading"
              className="text-xs font-semibold text-amber-200 sm:text-sm"
            >
              Live 1 FPS screen capture requires a desktop browser
            </h2>
            <p className="mt-0.5 text-xs text-amber-200/80">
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
            className="shrink-0 rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25 cursor-pointer"
          >
            Back to Desktop Capture
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.08] bg-[#0B0F14] p-1">
        <button
          id="mobile-mode-photo"
          type="button"
          onClick={() => setActiveTab('photo')}
          className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'photo'
              ? 'bg-[#18212E] text-slate-100 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Camera className="h-3.5 w-3.5 text-emerald-400" />
          <span>Upload / Snap Code Photo</span>
        </button>

        <button
          id="mobile-mode-sandbox"
          type="button"
          onClick={() => setActiveTab('sandbox')}
          className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'sandbox'
              ? 'bg-[#18212E] text-slate-100 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Code2 className="h-3.5 w-3.5 text-sky-400" />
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
            className={`rounded-lg border border-dashed p-5 text-center transition-colors ${
              isDragOver
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-white/15 bg-[#0B0F14]'
            }`}
          >
            <Upload className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-xs font-medium text-slate-200">
              Upload a screenshot or snap a photo of a laptop or terminal screen
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Images are automatically downscaled to ~720p JPEG and sent through
              the BugSight pipeline
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                id="upload-photo-btn"
                type="button"
                disabled={isCompressingPhoto}
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {isCompressingPhoto ? 'Compressing...' : 'Upload Screenshot'}
                </span>
              </button>

              <button
                id="snap-photo-btn"
                type="button"
                disabled={isCompressingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#161E29] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1E2938] disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-emerald-400" />
                <span>Snap Code Photo</span>
              </button>
            </div>
          </div>

          {photoError && (
            <p role="alert" className="text-xs text-rose-400">
              {photoError}
            </p>
          )}

          {photoPreview && (
            <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#0B0F14] p-2.5">
              <img
                src={photoPreview.imageDataUrl}
                alt="Compressed code snapshot preview"
                className="h-14 w-24 rounded border border-white/10 object-cover"
              />
              <div className="text-xs">
                <p className="font-medium text-slate-200">
                  Last Photo Compressed &amp; Dispatched
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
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
