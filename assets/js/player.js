import episodes from './episode-queue.js';

const dock = document.querySelector('[data-player]');
if (dock && episodes.length) mountPlayer(dock);

function mountPlayer(dock) {
  const control = (name) => dock.querySelector(`[data-player-${name}]`);
  const audio = dock.querySelector('audio');
  const cover = dock.querySelector('.player-cover');
  const title = dock.querySelector('.track-title');
  const toggle = control('toggle');
  const toggleIcon = toggle.querySelector('path');
  const back = control('back');
  const forward = control('forward');
  const seek = control('seek');
  const elapsed = control('elapsed');
  const duration = control('duration');
  const speed = control('speed');
  const mute = control('mute');
  const muteIcon = mute.querySelector('path');
  const volume = control('volume');
  const share = control('share');
  const download = control('download');
  const status = control('status');
  const message = control('message');
  const retry = control('retry');
  const mediaSession = navigator.mediaSession;
  const playLinkSelector = 'a[data-play-episode]';
  const indexByUrl = new Map(episodes.map((episode, index) => [episode.url, index]));

  let currentIndex = indexByUrl.get(window.location.pathname) ?? 0;
  let current = episodes[currentIndex];
  let loadedIndex = -1;
  let phase = 'idle';
  let pendingPlay = null;
  let scrubbing = false;
  let timelineLength = 0;
  let elapsedSecond = -1;
  let lastVolume = audio.volume;
  let errorMessage = '';
  let shareMessage = '';
  let shareTimer;

  const isPlaying = () => phase === 'playing' || phase === 'buffering';
  const mediaDuration = () => Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
  const clampTime = (time, length) => Math.min(length, Math.max(0, time));

  function formatTime(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const remainder = String(total % 60).padStart(2, '0');
    if (minutes < 60) return `${minutes}:${remainder}`;
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${remainder}`;
  }

  function paintRange(input, fraction) {
    input.style.setProperty('--fill', `${fraction * 100}%`);
  }

  function updateProgress() {
    const time = scrubbing ? seek.valueAsNumber : audio.currentTime;
    if (!scrubbing) seek.value = time;
    paintRange(seek, timelineLength ? clampTime(time, timelineLength) / timelineLength : 0);
    const second = Math.floor(time);
    if (second === elapsedSecond) return;

    elapsedSecond = second;
    const elapsedText = formatTime(second);
    const durationText = duration.textContent;
    elapsed.textContent = elapsedText;
    seek.setAttribute('aria-valuetext', durationText === '–:––' ? elapsedText : `${elapsedText} of ${durationText}`);
  }

  function updateTimeline() {
    timelineLength = mediaDuration();
    seek.disabled = back.disabled = forward.disabled = !timelineLength || phase === 'error';
    seek.max = timelineLength || 1;
    const knownLength = timelineLength || current.duration;
    const durationText = knownLength > 0 ? formatTime(knownLength) : '–:––';
    if (duration.textContent !== durationText) {
      duration.textContent = durationText;
      elapsedSecond = -1;
    }
    updateProgress();
  }

  function syncPlayLinks() {
    for (const link of document.querySelectorAll(playLinkSelector)) {
      const index = indexByUrl.get(link.dataset.playEpisode);
      if (index === undefined) continue;
      const active = index === currentIndex;
      const playing = active && isPlaying();
      const action = playing ? 'Pause' : active && phase === 'loading' ? 'Cancel loading' : 'Play';
      link.toggleAttribute('data-playing', playing);
      link.setAttribute('role', 'button');
      const label = link.querySelector('[data-play-label]');
      const visibleLabel = `${action} episode`;
      if (label) label.textContent = visibleLabel;
      link.setAttribute('aria-label', `${label ? `${visibleLabel}:` : action} ${episodes[index].title}`);
    }
  }

  function syncPlaybackControls() {
    const playing = isPlaying();
    const loading = phase === 'loading';
    const action = playing ? 'Pause' : loading ? 'Cancel loading' : 'Play';
    toggle.toggleAttribute('data-playing', playing);
    toggle.setAttribute('aria-label', `${action} ${current.title}`);
    toggle.title = `${action} episode`;
    toggleIcon.setAttribute('d', playing ? 'M6 5h4v14H6zM14 5h4v14h-4z'
      : loading ? 'M6 6h12v12H6z' : 'M8 5.5 19 12 8 18.5Z');
    syncPlayLinks();
  }

  function renderStatus() {
    const playbackMessage = phase === 'error' ? errorMessage
      : phase === 'loading' ? 'Loading audio…'
      : phase === 'buffering' ? 'Buffering audio…'
      : '';
    const text = playbackMessage && shareMessage ? `${playbackMessage} ${shareMessage}` : playbackMessage || shareMessage;
    status.hidden = !text;
    message.textContent = text;
    retry.hidden = phase !== 'error';
  }

  function clearShareMessage() {
    window.clearTimeout(shareTimer);
    shareMessage = '';
  }

  function reportShare(text, episode) {
    if (episode !== current) return;
    clearShareMessage();
    shareMessage = text;
    renderStatus();
    shareTimer = window.setTimeout(() => {
      shareMessage = '';
      renderStatus();
    }, 3500);
  }

  function renderTrack() {
    title.href = current.url;
    title.textContent = title.title = current.title;
    cover.hidden = !current.cover;
    if (current.cover) cover.src = current.cover;
    else cover.removeAttribute('src');
    download.href = current.audio;
    download.setAttribute('aria-label', `Download audio for ${current.title}`);
    share.setAttribute('aria-label', `Share ${current.title}`);
  }

  function syncMediaPosition() {
    if (!mediaSession?.setPositionState) return;
    const length = mediaDuration();
    if (!length || phase === 'ended' || phase === 'error') {
      mediaSession.setPositionState();
      return;
    }
    mediaSession.setPositionState({
      duration: length,
      position: clampTime(audio.currentTime, length),
      playbackRate: audio.playbackRate,
    });
  }

  function setPhase(next) {
    phase = next;
    syncPlaybackControls();
    renderStatus();
    updateTimeline();
    if (!mediaSession) return;
    if (phase === 'ended' || phase === 'error') {
      mediaSession.playbackState = 'none';
      mediaSession.metadata = null;
    } else {
      mediaSession.playbackState = isPlaying() ? 'playing' : 'paused';
    }
    syncMediaPosition();
  }

  function setMediaMetadata() {
    if (!mediaSession || !window.MediaMetadata) return;
    mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: 'Beyond Vibe Coding',
      artwork: current.cover ? [{ src: current.cover }] : [],
    });
  }

  function fail(text) {
    pendingPlay = null;
    scrubbing = false;
    audio.pause();
    errorMessage = text;
    setPhase('error');
  }

  function startPlayback(index = currentIndex) {
    const switching = index !== currentIndex;
    if (!switching && (pendingPlay || (!audio.paused && !audio.ended))) return;

    const restartSession = loadedIndex !== index || phase === 'ended' || phase === 'error';
    // Only the latest play request may change the state on rejection. Changing
    // src or pausing can reject any outstanding play() promise with AbortError.
    const request = {};
    pendingPlay = request;
    if (switching) {
      audio.pause();
      currentIndex = index;
      current = episodes[index];
      clearShareMessage();
      renderTrack();
    }
    if (loadedIndex !== index || phase === 'error' || audio.error) {
      loadedIndex = index;
      scrubbing = false;
      audio.src = current.audio;
    }
    if (restartSession) setMediaMetadata();
    setPhase('loading');
    audio.play().then(() => {
      if (pendingPlay === request) pendingPlay = null;
    }, (error) => {
      if (pendingPlay !== request) return;
      pendingPlay = null;
      if (error.name === 'AbortError') setPhase('paused');
      else if (error.name === 'NotAllowedError') fail('Playback did not start. Select Retry to play this episode.');
      else fail('Audio could not be played.');
    });
  }

  function pausePlayback() {
    pendingPlay = null;
    audio.pause();
    if (phase === 'loading' || isPlaying()) setPhase('paused');
  }

  function togglePlayback(index = currentIndex) {
    if (index === currentIndex && (phase === 'loading' || isPlaying())) pausePlayback();
    else startPlayback(index);
  }

  function seekTo(time) {
    const length = mediaDuration();
    if (!length || phase === 'error') return;
    audio.currentTime = clampTime(time, length);
    updateProgress();
    syncMediaPosition();
  }

  function skip(seconds) {
    seekTo(audio.currentTime + seconds);
  }

  function commitScrub() {
    if (!scrubbing) return;
    scrubbing = false;
    seekTo(seek.valueAsNumber);
  }

  function cancelScrub() {
    if (!scrubbing) return;
    scrubbing = false;
    updateProgress();
  }

  function syncVolume() {
    if (audio.volume > 0) lastVolume = audio.volume;
    const level = audio.muted ? 0 : audio.volume;
    volume.value = level;
    paintRange(volume, level);
    volume.setAttribute('aria-valuetext', `${Math.round(level * 100)}%`);
    mute.title = level ? 'Mute' : 'Unmute';
    mute.setAttribute('aria-label', mute.title);
    muteIcon.setAttribute('d', level ? 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14'
      : 'M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6');
  }

  async function shareEpisode() {
    const episode = current;
    const data = { title: episode.title, url: new URL(episode.url, window.location.href).href };
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(data.url);
        reportShare('Episode link copied.', episode);
        return;
      } catch {
        // Clipboard access may be denied despite support for the API.
      }
    }
    reportShare('Could not share the episode link.', episode);
  }

  function registerMediaHandlers() {
    if (!mediaSession?.setActionHandler) return;
    const handlers = {
      play: () => startPlayback(),
      pause: pausePlayback,
      seekbackward: ({ seekOffset = 10 }) => skip(-seekOffset),
      seekforward: ({ seekOffset = 10 }) => skip(seekOffset),
      seekto: ({ seekTime }) => seekTo(seekTime),
    };
    for (const [action, handler] of Object.entries(handlers)) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch (error) {
        if (error.name !== 'NotSupportedError' && error.name !== 'TypeError') throw error;
      }
    }
  }

  audio.addEventListener('playing', () => {
    if (!audio.paused && !audio.ended && !audio.error && audio.readyState >= audio.HAVE_FUTURE_DATA) setPhase('playing');
  });
  audio.addEventListener('waiting', () => {
    if (phase === 'playing' && !audio.paused && audio.readyState < audio.HAVE_FUTURE_DATA) setPhase('buffering');
  });
  audio.addEventListener('pause', () => {
    if (audio.paused && !audio.ended && (phase === 'loading' || isPlaying())) pausePlayback();
  });
  audio.addEventListener('ended', () => {
    if (!audio.ended) return;
    pendingPlay = null;
    scrubbing = false;
    if (currentIndex + 1 < episodes.length) startPlayback(currentIndex + 1);
    else setPhase('ended');
  });
  audio.addEventListener('error', () => {
    if (audio.error) fail('Audio could not be loaded.');
  });
  audio.addEventListener('timeupdate', () => {
    if (!scrubbing) updateProgress();
  });
  audio.addEventListener('durationchange', () => {
    updateTimeline();
    syncMediaPosition();
  });
  audio.addEventListener('loadedmetadata', updateTimeline);
  audio.addEventListener('seeked', syncMediaPosition);
  audio.addEventListener('volumechange', syncVolume);
  audio.addEventListener('ratechange', () => {
    speed.value = audio.playbackRate;
    syncMediaPosition();
  });

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest(playLinkSelector);
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const index = indexByUrl.get(link.dataset.playEpisode);
    if (index === undefined) return;
    event.preventDefault();
    togglePlayback(index);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== ' ' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest(`${playLinkSelector}[role="button"]`);
    if (!link) return;
    event.preventDefault();
    if (!event.repeat) link.click();
  });

  document.addEventListener('podcast:navigated', syncPlayLinks);

  toggle.addEventListener('click', () => togglePlayback());
  back.addEventListener('click', () => skip(-10));
  forward.addEventListener('click', () => skip(10));
  retry.addEventListener('click', () => {
    startPlayback();
    toggle.focus();
  });
  seek.addEventListener('input', () => {
    scrubbing = true;
    updateProgress();
  });
  seek.addEventListener('change', commitScrub);
  window.addEventListener('pointerup', commitScrub);
  seek.addEventListener('pointercancel', cancelScrub);
  seek.addEventListener('blur', cancelScrub);
  speed.addEventListener('change', () => {
    audio.defaultPlaybackRate = audio.playbackRate = Number(speed.value);
  });
  mute.addEventListener('click', () => {
    if (audio.volume === 0) {
      audio.volume = lastVolume;
      audio.muted = false;
    } else {
      audio.muted = !audio.muted;
    }
  });
  volume.addEventListener('input', () => {
    audio.volume = volume.valueAsNumber;
    audio.muted = false;
  });
  share.hidden = !navigator.share && !navigator.clipboard?.writeText;
  share.addEventListener('click', shareEpisode);

  renderTrack();
  syncPlaybackControls();
  updateTimeline();
  syncVolume();
  registerMediaHandlers();
  dock.hidden = false;

  const measureDock = () => {
    document.documentElement.style.setProperty('--player-height', `${Math.ceil(dock.getBoundingClientRect().height)}px`);
  };
  measureDock();
  if (window.ResizeObserver) new ResizeObserver(measureDock).observe(dock);
  else window.addEventListener('resize', measureDock);
}
