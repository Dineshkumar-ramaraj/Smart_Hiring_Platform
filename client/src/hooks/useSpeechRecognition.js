import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const ERROR_MESSAGES = {
  'not-allowed':
    'Microphone permission was denied. Allow microphone access in your browser or type your answer below.',
  'service-not-allowed':
    'Speech recognition is blocked by browser settings. Use text input below.',
  'audio-capture':
    'No microphone was detected. Connect a microphone or type your answer below.',
  'no-speech': 'No speech detected. Try speaking clearly or type your answer.',
  network: 'Speech recognition encountered a network issue. You can continue typing below.',
};

export function useSpeechRecognition() {
  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const supported = Boolean(SpeechRecognitionCtor);
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition instance
      }
    }
    setListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(
    (onFinalTranscript, onSpeechActivity) => {
      if (!SpeechRecognitionCtor) {
        setError('Voice recognition is not supported in this browser. Please use text input.');
        return;
      }

      if (listening) {
        stopListening();
        return;
      }

      setError(null);
      setInterimTranscript('');

      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setListening(true);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalChunk = '';

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const transcript = result[0]?.transcript || '';
            if (result.isFinal) {
              finalChunk += `${transcript.trim()} `;
            } else {
              interim += transcript;
            }
          }

          setInterimTranscript(interim.trim());
          if ((finalChunk.trim() || interim.trim()) && onSpeechActivity) {
            onSpeechActivity();
          }
          if (finalChunk.trim() && onFinalTranscript) {
            onFinalTranscript(finalChunk.trim());
          }
        };

        recognition.onerror = (event) => {
          const message =
            ERROR_MESSAGES[event.error] ||
            'Voice capture interrupted. You can continue typing your answer.';
          setError(message);
          setListening(false);
          setInterimTranscript('');
        };

        recognition.onend = () => {
          setListening(false);
          setInterimTranscript('');
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setError('Unable to start microphone capture. Please use text input.');
        setListening(false);
      }
    },
    [SpeechRecognitionCtor, listening, stopListening]
  );

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return useMemo(
    () => ({
      supported,
      listening,
      interimTranscript,
      error,
      startListening,
      stopListening,
    }),
    [supported, listening, interimTranscript, error, startListening, stopListening]
  );
}
