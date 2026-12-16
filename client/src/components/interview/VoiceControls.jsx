import { Mic, MicOff, Pause, Play, Square, Volume2 } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function VoiceControls({
  questionText,
  speechSynthesis,
  speechRecognition,
  onTranscriptFinalized,
  disabled = false,
}) {
  const {
    supported: ttsSupported,
    speaking,
    paused,
    speak,
    pause,
    resume,
    stop,
  } = speechSynthesis;

  const {
    supported: sttSupported,
    listening,
    interimTranscript,
    error: sttError,
    startListening,
    stopListening,
  } = speechRecognition;

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {ttsSupported ? (
            <>
              {!speaking ? (
                <Button
                  variant="secondary"
                  disabled={disabled || !questionText}
                  onClick={() => speak(questionText)}
                >
                  <Volume2 className="h-4 w-4 text-indigo-600" />
                  <span>Play Question</span>
                </Button>
              ) : (
                <>
                  {paused ? (
                    <Button variant="secondary" onClick={resume}>
                      <Play className="h-4 w-4 text-indigo-600" />
                      <span>Resume Playback</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={pause}>
                      <Pause className="h-4 w-4 text-indigo-600" />
                      <span>Pause Playback</span>
                    </Button>
                  )}
                  <Button variant="secondary" onClick={stop}>
                    <Square className="h-4 w-4 text-rose-600" />
                    <span>Stop Playback</span>
                  </Button>
                </>
              )}
            </>
          ) : (
            <span className="text-xs text-slate-500">
              Audio playback is unavailable in this browser; text mode active.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {sttSupported ? (
            listening ? (
              <Button variant="danger" onClick={stopListening}>
                <MicOff className="h-4 w-4" />
                <span>Stop Listening</span>
              </Button>
            ) : (
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => startListening(onTranscriptFinalized)}
              >
                <Mic className="h-4 w-4 text-indigo-600" />
                <span>Speak Answer</span>
              </Button>
            )
          ) : (
            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
              Voice dictation unsupported — type answer below
            </span>
          )}
        </div>
      </div>

      {listening && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
          <span className="font-semibold">Listening...</span>{' '}
          {interimTranscript ? (
            <span className="italic">{interimTranscript}</span>
          ) : (
            <span>Speak your answer clearly. Recognized text is editable and will not auto-submit.</span>
          )}
        </div>
      )}

      {sttError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {sttError}
        </div>
      )}
    </section>
  );
}
