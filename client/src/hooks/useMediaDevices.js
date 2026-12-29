import { useCallback, useEffect, useRef, useState } from 'react';

export function useMediaDevices() {
  const [cameras, setCameras] = useState([]);
  const [microphones, setMicrophones] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [selectedMicId, setSelectedMicId] = useState('');
  const [selectedSpeakerId, setSelectedSpeakerId] = useState('');

  const [stream, setStream] = useState(null);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [micLevel, setMicLevel] = useState(0);
  const [mediaError, setMediaError] = useState(null);
  const [hasPermission, setHasPermission] = useState(false);

  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);

  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  const stopMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopStream = useCallback(() => {
    stopMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStream(null);
  }, [stopMeter]);

  const enumerate = useCallback(async () => {
    if (!supported || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      const mics = devices.filter((d) => d.kind === 'audioinput');
      const spks = devices.filter((d) => d.kind === 'audiooutput');
      setCameras(cams);
      setMicrophones(mics);
      setSpeakers(spks);
      if (cams.length && !selectedCameraId) setSelectedCameraId(cams[0].deviceId);
      if (mics.length && !selectedMicId) setSelectedMicId(mics[0].deviceId);
      if (spks.length && !selectedSpeakerId) setSelectedSpeakerId(spks[0].deviceId);
    } catch {
      // ignore enumeration errors
    }
  }, [supported, selectedCameraId, selectedMicId, selectedSpeakerId]);

  const startMeter = useCallback(
    (mediaStream) => {
      stopMeter();
      const audioTracks = mediaStream.getAudioTracks();
      if (!audioTracks.length) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const source = ctx.createMediaStreamSource(mediaStream);
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        audioCtxRef.current = ctx;

        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Web Audio unavailable in headless tests
      }
    },
    [stopMeter]
  );

  const startMedia = useCallback(
    async ({ videoId, audioId, wantVideo = true, wantAudio = true } = {}) => {
      if (!supported) {
        setMediaError('Camera and microphone APIs are not supported in this browser.');
        return null;
      }
      stopStream();
      setMediaError(null);
      try {
        const constraints = {
          video: wantVideo
            ? videoId
              ? { deviceId: { exact: videoId } }
              : true
            : false,
          audio: wantAudio
            ? audioId
              ? { deviceId: { exact: audioId } }
              : true
            : false,
        };
        const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = mediaStream;
        setStream(mediaStream);
        setHasPermission(true);
        setCameraEnabled(wantVideo && mediaStream.getVideoTracks().length > 0);
        setMicEnabled(wantAudio && mediaStream.getAudioTracks().length > 0);
        if (wantAudio) startMeter(mediaStream);
        await enumerate();
        return mediaStream;
      } catch (err) {
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Camera or microphone permission was denied. Allow access in browser settings or continue in text mode.'
            : err?.name === 'NotFoundError'
              ? 'No camera or microphone was detected on this device.'
              : 'Unable to access camera or microphone.';
        setMediaError(msg);
        return null;
      }
    },
    [supported, stopStream, startMeter, enumerate]
  );

  const toggleCamera = useCallback(() => {
    const active = streamRef.current;
    if (!active) return;
    const videoTracks = active.getVideoTracks();
    const next = !cameraEnabled;
    videoTracks.forEach((t) => {
      t.enabled = next;
    });
    setCameraEnabled(next);
  }, [cameraEnabled]);

  const toggleMic = useCallback(() => {
    const active = streamRef.current;
    if (!active) return;
    const audioTracks = active.getAudioTracks();
    const next = !micEnabled;
    audioTracks.forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  }, [micEnabled]);

  const testSpeakerChime = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
      setTimeout(() => ctx.close().catch(() => {}), 600);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  return {
    supported,
    cameras,
    microphones,
    speakers,
    selectedCameraId,
    selectedMicId,
    selectedSpeakerId,
    setSelectedCameraId,
    setSelectedMicId,
    setSelectedSpeakerId,
    stream,
    cameraEnabled,
    micEnabled,
    micLevel,
    mediaError,
    hasPermission,
    startMedia,
    stopStream,
    enumerate,
    toggleCamera,
    toggleMic,
    testSpeakerChime,
  };
}
