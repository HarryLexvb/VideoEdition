import { useEffect, useRef } from 'react';

import type { MediaTrack } from '../model/types';

function release(audio: HTMLAudioElement): void {
  audio.pause();
  audio.src = '';
  audio.remove();
}

function setMuted(element: HTMLMediaElement, muted: boolean): void {
  element.muted = muted;
}

/**
 * Applies track mute state to the preview and, once audio is extracted, plays it from a
 * hidden <audio> element kept in step with the video.
 */
export function useExtractedAudioPlayback(mediaElement: HTMLVideoElement | null, tracks: MediaTrack[]): void {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const videoTrack = tracks.find((t) => t.kind === 'video');
    if (mediaElement && videoTrack) {
      setMuted(mediaElement, videoTrack.muted);
    }
  }, [mediaElement, tracks]);

  useEffect(() => {
    const audioTrack = tracks.find((t) => t.kind === 'audio');

    if (!audioTrack || !mediaElement) {
      if (audioRef.current) {
        release(audioRef.current);
        audioRef.current = null;
      }
      return;
    }

    if (!audioRef.current) {
      const created = new Audio();
      created.preload = 'auto';
      created.style.display = 'none';
      document.body.appendChild(created);
      audioRef.current = created;
    }

    const audio = audioRef.current;
    const video = mediaElement;
    const play = () => void audio.play().catch(() => undefined);

    if (audio.src !== audioTrack.sourceUrl) {
      audio.src = audioTrack.sourceUrl;
      audio.load();
    }
    audio.muted = audioTrack.muted;

    function onPlay(): void {
      audio.currentTime = video.currentTime;
      play();
    }
    function onPause(): void {
      audio.pause();
    }
    function onSeeked(): void {
      audio.currentTime = video.currentTime;
    }
    function onTimeUpdate(): void {
      if (Math.abs(audio.currentTime - video.currentTime) > 0.3) {
        audio.currentTime = video.currentTime;
      }
    }

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('timeupdate', onTimeUpdate);

    if (!video.paused) onPlay();

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [mediaElement, tracks]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        release(audioRef.current);
        audioRef.current = null;
      }
    };
  }, []);
}
