import { useCallback, useState } from 'react';
import { AlertTriangle, KeyRound, X } from 'lucide-react';
import { ActivityLogPanel } from './components/ActivityLogPanel';
import { BugAlertsFeed } from './components/BugAlertsFeed';
import { Header } from './components/Header';
import { HowItWorksStrip } from './components/HowItWorksStrip';
import { LiveDemoSandbox } from './components/LiveDemoSandbox';
import { MobileFallbackPanel } from './components/MobileFallbackPanel';
import { ScreenWatcherPanel } from './components/ScreenWatcherPanel';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { useAnalysisPipeline } from './hooks/useAnalysisPipeline';
import { useDemoSandbox } from './hooks/useDemoSandbox';
import { useScreenWatcher } from './hooks/useScreenWatcher';
import {
  clearGeminiApiKey,
  getStoredGeminiApiKey,
  getStoredIntroCollapsed,
  getStoredVoiceMuted,
  isGeminiApiKeyRemembered,
  resolveGeminiApiKey,
  saveGeminiApiKey,
  setStoredIntroCollapsed,
  setStoredVoiceMuted,
} from './services/settings';
import type { BugAlert } from './types/bugsight';

export function App() {
  const [storedKey, setStoredKey] = useState<string>(() => getStoredGeminiApiKey());
  const [isKeyRemembered, setIsKeyRemembered] = useState<boolean>(() =>
    isGeminiApiKeyRemembered(),
  );
  const [apiKeyResolution, setApiKeyResolution] = useState(() =>
    resolveGeminiApiKey(),
  );
  const [isMuted, setIsMuted] = useState<boolean>(() => getStoredVoiceMuted());
  const [isIntroCollapsed, setIsIntroCollapsed] = useState<boolean>(() =>
    getStoredIntroCollapsed(),
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMobilePreview, setIsMobilePreview] = useState(false);

  const pipeline = useAnalysisPipeline({ isMuted });

  const sandbox = useDemoSandbox({
    onSandboxError: pipeline.analyzeSandboxError,
    onLog: pipeline.appendLog,
    onFixVerified: pipeline.markFixVerified,
  });

  const screenWatcher = useScreenWatcher({
    onFrameTrigger: pipeline.analyzeCapturedFrame,
    onWatchingChange: pipeline.setScreenWatchingActive,
    onLog: pipeline.appendLog,
    getLastAnalysisAt: pipeline.getLastAnalysisAt,
    getActiveCooldownMs: pipeline.getActiveCooldownMs,
    isAnalyzing: pipeline.isAnalyzing,
  });

  const showMobileFallback =
    !screenWatcher.isDisplayMediaSupported || isMobilePreview;

  const handleToggleMute = useCallback(() => {
    const next = !isMuted;
    setIsMuted(next);
    setStoredVoiceMuted(next);
    pipeline.appendLog(
      'voice',
      next ? 'Voice alerts muted' : 'Voice alerts unmuted',
    );
  }, [isMuted, pipeline]);

  const handleSaveKey = useCallback(
    (key: string, rememberOnDevice: boolean = false) => {
      saveGeminiApiKey(key, rememberOnDevice);
      const nextStored = getStoredGeminiApiKey();
      const resolved = resolveGeminiApiKey();
      setStoredKey(nextStored);
      setIsKeyRemembered(isGeminiApiKeyRemembered());
      setApiKeyResolution(resolved);
      if (resolved.source !== 'none') {
        pipeline.clearApiError();
      }
      pipeline.appendLog(
        'system',
        nextStored
          ? rememberOnDevice
            ? 'Saved Gemini API key to localStorage'
            : 'Saved Gemini API key to sessionStorage'
          : 'Cleared stored Gemini API key',
        resolved.source === 'env'
          ? 'Using VITE_GEMINI_API_KEY fallback from .env'
          : undefined,
      );
    },
    [pipeline],
  );

  const handleClearStoredKey = useCallback(() => {
    clearGeminiApiKey();
    const resolved = resolveGeminiApiKey();
    setStoredKey('');
    setIsKeyRemembered(false);
    setApiKeyResolution(resolved);
    pipeline.appendLog(
      'system',
      'Cleared Gemini API key from browser storage',
      resolved.source === 'env'
        ? 'Active key fell back to VITE_GEMINI_API_KEY'
        : undefined,
    );
  }, [pipeline]);

  const handleToggleMobilePreview = useCallback(() => {
    const next = !isMobilePreview;
    if (next && screenWatcher.isWatching) {
      screenWatcher.stopWatching('Switched to Mobile Fallback preview');
    }
    setIsMobilePreview(next);
  }, [isMobilePreview, screenWatcher]);

  const handleToggleIntroCollapsed = useCallback(() => {
    const next = !isIntroCollapsed;
    setIsIntroCollapsed(next);
    setStoredIntroCollapsed(next);
  }, [isIntroCollapsed]);

  const handleApplyFixToSandbox = useCallback(
    (alert: BugAlert) => {
      if (!alert.fixed_code) return;
      const result = sandbox.applyFixAndVerify(alert.id, alert.fixed_code);
      if (!result.valid) {
        pipeline.reportInvalidFixFormat(alert.id, result);
      }
    },
    [pipeline, sandbox],
  );

  const apiError = pipeline.apiError;
  const isKeyBanner =
    apiError?.kind === 'missing_key' || apiError?.kind === 'invalid_key';

  const sharedSandboxProps = {
    code: sandbox.code,
    onChangeCode: sandbox.setCode,
    activePresetId: sandbox.activePresetId,
    onSelectPreset: sandbox.selectPreset,
    autoAnalyzeErrors: sandbox.autoAnalyzeErrors,
    onToggleAutoAnalyze: () =>
      sandbox.setAutoAnalyzeErrors((prev) => !prev),
    output: sandbox.output,
    verifiedFixed: sandbox.verifiedFixed,
    isRunning: sandbox.isRunning,
    hasRuntimeError: sandbox.hasRuntimeError,
    onRunCode: () => sandbox.runCode(),
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#0B0F14] text-slate-100">
      <Header
        status={pipeline.status}
        cooldownMs={pipeline.cooldownMs}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onOpenSettings={() => setIsSettingsOpen(true)}
        apiKeyResolution={apiKeyResolution}
        isDisplayMediaSupported={screenWatcher.isDisplayMediaSupported}
        isMobilePreview={isMobilePreview}
        onToggleMobilePreview={handleToggleMobilePreview}
      />

      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5">
        <HowItWorksStrip
          isCollapsed={isIntroCollapsed}
          onToggleCollapsed={handleToggleIntroCollapsed}
        />

        {apiError && (
          <div
            id="api-error-banner"
            role="alert"
            className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:mb-5 sm:px-5 ${
              apiError.kind === 'rate_limit'
                ? 'border-amber-500/40 bg-amber-950/35 text-amber-100'
                : 'border-red-500/40 bg-red-950/35 text-red-100'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  apiError.kind === 'rate_limit'
                    ? 'text-amber-300'
                    : 'text-red-300'
                }`}
              />
              <div className="min-w-0">
                <p className="font-semibold text-slate-50">{apiError.title}</p>
                <p
                  className={`hanging-quote mt-0.5 text-pretty ${
                    apiError.kind === 'rate_limit'
                      ? 'text-amber-100'
                      : 'text-red-100'
                  }`}
                >
                  {apiError.message}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isKeyBanner && (
                <button
                  id="banner-open-settings-btn"
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#111720] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800 motion-reduce:transition-none cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Open Settings</span>
                </button>
              )}
              <button
                id="dismiss-api-error-btn"
                type="button"
                onClick={pipeline.clearApiError}
                aria-label="Dismiss API error banner"
                className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-5">
          {/* Left Column (>=lg): Capture / Mobile Fallback + Collapsible Live Demo Sandbox */}
          <div className="contents lg:col-span-7 lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <div className="order-1 min-w-0 lg:order-none">
              {showMobileFallback ? (
                <MobileFallbackPanel
                  isPreviewOverride={
                    screenWatcher.isDisplayMediaSupported && isMobilePreview
                  }
                  onExitPreviewOverride={() => setIsMobilePreview(false)}
                  onPhotoReady={pipeline.analyzeCapturedFrame}
                  onSandboxWatchingChange={pipeline.setSandboxWatchingActive}
                  sandboxProps={sharedSandboxProps}
                />
              ) : (
                <ScreenWatcherPanel
                  isWatching={screenWatcher.isWatching}
                  status={pipeline.status}
                  changePercent={screenWatcher.changePercent}
                  cooldownMs={pipeline.cooldownMs}
                  framesSampled={screenWatcher.framesSampled}
                  sourceResolution={screenWatcher.sourceResolution}
                  lastPayloadMeta={pipeline.lastPayloadMeta}
                  errorMessage={screenWatcher.errorMessage}
                  videoRef={screenWatcher.videoRef}
                  onStartWatching={screenWatcher.startWatching}
                  onStopWatching={() => screenWatcher.stopWatching()}
                  onDismissError={screenWatcher.clearError}
                />
              )}
            </div>

            {!showMobileFallback && (
              <div className="order-3 min-w-0 lg:order-none">
                <LiveDemoSandbox
                  isOpen={sandbox.isOpen}
                  onToggleOpen={() => sandbox.setIsOpen((prev) => !prev)}
                  collapsible={true}
                  {...sharedSandboxProps}
                />
              </div>
            )}
          </div>

          {/* Right Column (>=lg): Bug Alerts Feed (surfaces above sandbox in split-screen) + Activity Log */}
          <div className="contents lg:col-span-5 lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <div className="order-2 min-w-0 lg:order-none">
              <BugAlertsFeed
                alerts={pipeline.alerts}
                recentErrors={pipeline.recentErrors}
                onCopyCode={pipeline.copyCodeSnippet}
                onCopyCommand={pipeline.copyTerminalCommand}
                onApplyFix={handleApplyFixToSandbox}
                onSpeakSummary={pipeline.emitVoiceAlert}
                onDismissAlert={pipeline.dismissAlert}
                onClearAlerts={pipeline.clearAlerts}
                onClearPreviews={pipeline.clearAlertPreviews}
              />
            </div>

            <div className="order-4 min-w-0 lg:order-none">
              <ActivityLogPanel
                logs={pipeline.logs}
                onClearLogs={pipeline.clearLogs}
              />
            </div>
          </div>
        </div>
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        apiKeyResolution={apiKeyResolution}
        storedKey={storedKey}
        isKeyRemembered={isKeyRemembered}
        onSaveKey={handleSaveKey}
        onClearStoredKey={handleClearStoredKey}
      />

      <ToastContainer
        toasts={pipeline.toasts}
        onDismiss={pipeline.dismissToast}
      />

      {/* Keep sandbox iframe mounted once at root so mode/tab switches never re-run /sandbox.html */}
      {sandbox.activeRunKey && (
        <iframe
          key={sandbox.activeRunKey}
          ref={sandbox.iframeRef}
          title="BugSight JS Sandbox"
          sandbox="allow-scripts"
          src="/sandbox.html"
          className="hidden"
        />
      )}
    </div>
  );
}

export default App;
