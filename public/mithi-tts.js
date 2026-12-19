/* SMART GEAR Bengali on-device voice powered by Mithi Tiny (Apache-2.0). */
(function () {
  'use strict';
  var worker = null, readyPromise = null, requestId = 0, generation = 0;
  var activeRequest = null, audioContext = null, activeSource = null, activePlaybackReject = null, readyReject = null;

  function stop() {
    generation++;
    if (activeSource) {
      try { activeSource.onended = null; activeSource.stop(0); } catch (_) {}
      activeSource = null;
    }
    if (activePlaybackReject) {
      var cancelPlayback = activePlaybackReject;
      activePlaybackReject = null;
      cancelPlayback(new Error('Voice playback stopped.'));
    }
    if (readyReject) {
      var cancelReady = readyReject;
      readyReject = null;
      cancelReady(new Error('Voice playback stopped.'));
    }
    if (activeRequest) {
      activeRequest.reject(new Error('Voice playback stopped.'));
      activeRequest = null;
    }
    if (worker) {
      try { worker.terminate(); } catch (_) {}
      worker = null;
      readyPromise = null;
    }
  }

  function createContext() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error('এই ব্রাউজারে অডিও চালানো যাচ্ছে না।');
    if (!audioContext || audioContext.state === 'closed') audioContext = new Ctx({ sampleRate: 24000 });
    // Called synchronously from the user's speaker-button click to satisfy mobile autoplay rules.
    var resumePromise = audioContext.resume();
    return resumePromise;
  }

  function ensureWorker(runId) {
    if (readyPromise && worker) return readyPromise;
    readyPromise = new Promise(function (resolve, reject) {
      var settled = false;
      readyReject = reject;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        readyReject = null;
        reject(new Error('বাংলা ভয়েস লোড হতে বেশি সময় লাগছে।'));
      }, 180000);
      try {
        worker = new Worker(new URL('mithi/worker.mjs', document.baseURI), { type: 'module' });
        worker.onmessage = function (event) {
          var message = event.data || {};
          if (message.type === 'ready' && !settled) {
            settled = true;
            readyReject = null;
            clearTimeout(timer);
            resolve();
            return;
          }
          if (message.type === 'chunk' && activeRequest && message.id === activeRequest.id) {
            activeRequest.chunks.push(new Float32Array(message.audio));
            return;
          }
          if (message.type === 'done' && activeRequest && message.id === activeRequest.id) {
            var current = activeRequest;
            activeRequest = null;
            current.resolve(current.chunks);
            return;
          }
          if (message.type === 'error') {
            var error = new Error(String(message.message || 'বাংলা ভয়েস তৈরি করা যায়নি।'));
            if (!settled) {
              settled = true;
              readyReject = null;
              clearTimeout(timer);
              reject(error);
            } else if (activeRequest && (message.id === undefined || message.id === activeRequest.id)) {
              var failed = activeRequest;
              activeRequest = null;
              failed.reject(error);
            }
          }
        };
        worker.onerror = function (event) {
          var error = new Error(event && event.message ? event.message : 'বাংলা ভয়েস মডিউল চালু হয়নি।');
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(error);
          } else if (activeRequest) {
            var failed = activeRequest;
            activeRequest = null;
            failed.reject(error);
          }
        };
        worker.postMessage({
          type: 'init',
          base: new URL('mithi/', document.baseURI).href,
          threads: Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2)),
          frontend: true
        });
      } catch (error) {
        clearTimeout(timer);
        settled = true;
        reject(error);
      }
    }).catch(function (error) {
      if (runId === generation) {
        if (worker) { try { worker.terminate(); } catch (_) {} }
        worker = null;
        readyPromise = null;
        readyReject = null;
      }
      throw error;
    });
    return readyPromise;
  }

  function synthesize(text, runId) {
    return new Promise(function (resolve, reject) {
      if (runId !== generation) return reject(new Error('Voice playback stopped.'));
      var id = ++requestId;
      activeRequest = { id: id, chunks: [], resolve: resolve, reject: reject };
      worker.postMessage({ type: 'synth', id: id, text: text, lang: 'bn', voice: 'charvi', opts: {}, pieces: null });
    });
  }

  function playSamples(chunks, runId) {
    return new Promise(function (resolve, reject) {
      if (runId !== generation) return reject(new Error('Voice playback stopped.'));
      var total = chunks.reduce(function (sum, chunk) { return sum + chunk.length; }, 0);
      if (!total) return reject(new Error('বাংলা ভয়েস কোনো অডিও তৈরি করেনি।'));
      try {
        var buffer = audioContext.createBuffer(1, total, 24000);
        var channel = buffer.getChannelData(0);
        var offset = 0;
        chunks.forEach(function (chunk) { channel.set(chunk, offset); offset += chunk.length; });
        var source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        activeSource = source;
        activePlaybackReject = reject;
        source.onended = function () {
          if (activeSource === source) activeSource = null;
          activePlaybackReject = null;
          if (runId === generation) resolve();
          else reject(new Error('Voice playback stopped.'));
        };
        source.start(0);
      } catch (error) { reject(error); }
    });
  }

  function makeChunks(text) {
    var sentences = String(text).match(/[^.!?।]+[.!?।]?/g) || [String(text)];
    var result = [], current = '';
    sentences.forEach(function (sentence) {
      var words = sentence.trim().split(/\s+/);
      words.forEach(function (word) {
        if (!word) return;
        var next = current ? current + ' ' + word : word;
        if (next.length > 220 && current) { result.push(current); current = word; }
        else current = next;
      });
      if (current) { result.push(current); current = ''; }
    });
    return result;
  }

  async function speak(text) {
    stop();
    var runId = generation;
    try {
      // Start/resume audio synchronously during the button click, before model loading begins.
      var audioReady = createContext();
      var parts = makeChunks(text);
      if (!parts.length) throw new Error('পড়ার মতো লেখা পাওয়া যায়নি।');
      await Promise.all([audioReady, ensureWorker(runId)]);
      if (runId !== generation) throw new Error('Voice playback stopped.');
      for (var i = 0; i < parts.length; i++) {
        var samples = await synthesize(parts[i], runId);
        if (runId !== generation) throw new Error('Voice playback stopped.');
        await playSamples(samples, runId);
      }
    } catch (error) {
      if (runId === generation && (!error || error.message !== 'Voice playback stopped.')) {
        if (worker) { try { worker.terminate(); } catch (_) {} }
        worker = null;
        readyPromise = null;
        readyReject = null;
      }
      throw error;
    }
  }

  window.SGMithi = {
    speak: speak,
    stop: stop,
    isSupported: function () {
      return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' &&
        !!(window.AudioContext || window.webkitAudioContext);
    },
    isReady: function () { return !!worker && !!readyPromise; }
  };
})();