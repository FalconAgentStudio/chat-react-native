var CHAT_UPLOAD_TYPES = {
	"image/png": "images",
	"image/jpeg": "images",
	"image/webp": "images",
	"application/pdf": "pdfs",
	"audio/mpeg": "mp3",
	"audio/mp3": "mp3",
	"audio/mp4": "m4a",
	"audio/m4a": "m4a",
	"audio/x-m4a": "m4a",
	"audio/aac": "aac",
	"audio/wav": "wav",
	"audio/x-wav": "wav",
	"audio/ogg": "ogg",
	"audio/opus": "opus",
	"audio/webm": "webm",
	"audio/flac": "flac",
	"audio/x-flac": "flac"
};
function chatUploadKind(type) {
	if (!Object.hasOwn(CHAT_UPLOAD_TYPES, type)) return void 0;
	const kind = CHAT_UPLOAD_TYPES[type];
	return kind === "images" || kind === "pdfs" ? kind : "audio";
}
var KINDS = new Set([
	"image",
	"video",
	"audio",
	"document"
]);
function text(value, max) {
	return typeof value === "string" && value.trim() !== "" ? value.slice(0, max) : void 0;
}
function https(value) {
	if (typeof value !== "string") return void 0;
	try {
		return new URL(value).protocol === "https:" ? value : void 0;
	} catch {
		return;
	}
}
function replyFilesOf(value) {
	if (!Array.isArray(value)) return [];
	const out = [];
	for (const one of value) {
		if (out.length >= 10) break;
		if (one === null || typeof one !== "object") continue;
		const file = one;
		const link = https(file["link"]);
		const name = text(file["name"], 200);
		const kind = file["kind"];
		if (name && file["unavailable"] === true && (kind === "image" || kind === "video")) {
			out.push({
				name,
				kind,
				link: "",
				unavailable: true
			});
			continue;
		}
		const download = https(file["download_link"]);
		if (!link || !name || typeof kind !== "string" || !KINDS.has(kind)) continue;
		const caption = text(file["caption"], 200);
		const alt = text(file["alt"], 500);
		out.push({
			name,
			kind,
			link,
			...download && new URL(download).origin === new URL(link).origin ? { download_link: download } : {},
			...caption ? { caption } : {},
			...alt ? { alt } : {}
		});
	}
	return out;
}
function openEventStream(url, fetcher, readStream, credentials = "omit", after) {
	const listeners = new Map();
	const control = new AbortController();
	let closed = false;
	const fire = (type, data) => listeners.get(type)?.({ data });
	const run = async () => {
		try {
			const answer = await fetcher(url, {
				headers: {
					Accept: "text/event-stream",
					...after === void 0 ? {} : { "Last-Event-ID": after }
				},
				credentials,
				signal: control.signal
			});
			if (!answer.ok || answer.body === null) {
				fire("error", "");
				return;
			}
			fire("open", "");
			const decoder = new TextDecoder();
			let held = "";
			for await (const value of readStream(answer)) {
				held += decoder.decode(value, { stream: true });
				const chunks = held.split("\n\n");
				held = chunks.pop() ?? "";
				for (const chunk of chunks) {
					const event = parse$3(chunk);
					if (event === null) continue;
					fire(event.type, event.data);
				}
			}
			fire("ended", "");
		} catch {
			if (closed) return;
			fire("error", "");
			return;
		}
	};
	run();
	return {
		addEventListener(type, listener) {
			listeners.set(type, listener);
		},
		close() {
			closed = true;
			control.abort();
		}
	};
}
function parse$3(chunk) {
	let type = "message";
	const data = [];
	for (const line of chunk.split("\n")) {
		if (line === "" || line.startsWith(":")) continue;
		const at = line.indexOf(":");
		const field = at === -1 ? line : line.slice(0, at);
		const value = at === -1 ? "" : line.slice(at + 1).replace(/^ /, "");
		if (field === "event") type = value;
		else if (field === "data") data.push(value);
	}
	return data.length === 0 ? null : {
		type,
		data: data.join("\n")
	};
}
var NOBODY = {
	person: "",
	named: false,
	confirmed: false
};
var SOMEBODY = {
	...NOBODY,
	person: "?"
};
var namedOnly = (person) => person === "" ? NOBODY : {
	person,
	named: true,
	confirmed: false
};
var unreadable = (person) => person.startsWith("?");
function relation(owner, who) {
	if (owner === who) return "same";
	if (owner === "") return "first";
	if (who !== "" && (unreadable(owner) || unreadable(who))) return "unsure";
	return "different";
}
function whoseChat(owner, who, heard) {
	const is = relation(owner.person, who);
	const keep = (as = owner) => ({
		chat: "keep",
		owner: as
	});
	switch (heard) {
		case "asked": return is === "different" && !owner.confirmed ? {
			chat: "new",
			owner: namedOnly(who)
		} : keep();
		case "accepted": return keep({
			person: who,
			named: true,
			confirmed: true
		});
		case "other": return {
			chat: "new",
			owner: namedOnly(who)
		};
		case "refused": return is === "first" && !unreadable(who) ? keep(namedOnly(who)) : keep();
		case "unanswered":
			if (is === "same") return keep();
			if (is === "first") return keep(namedOnly(who));
			return {
				chat: "hide",
				owner: {
					...owner,
					named: true
				}
			};
		case "nobody": return owner.named ? {
			chat: "new",
			owner: NOBODY
		} : keep();
		case "silent": return {
			chat: owner.named ? "hide" : "keep",
			owner
		};
		case "code": return keep(owner.person === "" ? SOMEBODY : owner);
	}
}
var carries = (from, to, accepted = false) => from === to || from === "" || accepted && from === "?";
var writeOwner = ({ person, named, confirmed }) => person + " " + (named ? "n" : "") + (confirmed ? "c" : "");
function readOwner(kept) {
	const [, person, marks = ""] = /^(\??[0-9a-z]*)(?: (n?c?))?$/.exec(kept ?? "?") ?? [];
	if (person === void 0) return SOMEBODY;
	return {
		person,
		named: marks.includes("n"),
		confirmed: marks.includes("c")
	};
}
var callbacks = new WeakMap();
function personKey(agent, proof) {
	if (typeof proof !== "string") {
		const known = callbacks.get(proof) ?? "?" + Math.random().toString(36).slice(2);
		callbacks.set(proof, known);
		return known;
	}
	const subject = subjectOf(proof);
	return subject === void 0 ? "?" + hash(agent + "\n" + proof) : hash(agent + "\n" + subject);
}
function subjectOf(proof) {
	try {
		const claims = (proof.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
		const { sub } = JSON.parse(atob(claims));
		return typeof sub === "string" && sub !== "" ? sub : void 0;
	} catch {
		return;
	}
}
function hash(text) {
	let a = 0xdeadbeef;
	let b = 0x41c6ce57;
	for (let at = 0; at < text.length; at++) {
		const code = text.charCodeAt(at);
		a = Math.imul(a ^ code, 0x9e3779b1);
		b = Math.imul(b ^ code, 0x5f356495);
	}
	a = Math.imul(a ^ a >>> 16, 0x85ebca6b) ^ Math.imul(b ^ b >>> 13, 0xc2b2ae35);
	b = Math.imul(b ^ b >>> 16, 0x85ebca6b) ^ Math.imul(a ^ a >>> 13, 0xc2b2ae35);
	return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
function personMark(agent) {
	const { window } = globalThis;
	const browser = typeof window?.addEventListener === "function" ? window : void 0;
	const key = "falcon.chat.person." + agent;
	const read = () => {
		try {
			return browser?.localStorage.getItem(key);
		} catch {
			return;
		}
	};
	let seen = read();
	return {
		moved: () => seen !== read(),
		take(id) {
			try {
				browser?.localStorage.setItem(key, id);
				seen = read();
			} catch {}
		},
		watch(look) {
			const back = (event) => {
				if (event.persisted) look();
			};
			browser?.addEventListener("storage", look);
			browser?.addEventListener("pageshow", back, true);
			return () => {
				browser?.removeEventListener("storage", look);
				browser?.removeEventListener("pageshow", back, true);
			};
		}
	};
}
var RemoteMedia = class {
	listeners = new Set();
	snapshot = {
		state: "waiting",
		soundBlocked: false
	};
	get current() {
		return this.snapshot;
	}
	subscribe(listener) {
		listener(this.snapshot);
		if (this.snapshot.state !== "ended") this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}
	update(change) {
		if (this.snapshot.state === "ended") return;
		const replaced = change.video && change.video !== this.snapshot.video;
		this.snapshot = {
			...this.snapshot,
			...replaced ? { state: "waiting" } : {},
			...change
		};
		for (const listener of this.listeners) try {
			listener(this.snapshot);
		} catch {
			this.listeners.delete(listener);
		}
	}
	firstFrame() {
		if (this.snapshot.video) this.update({ state: "playing" });
	}
	stalled(detached = false) {
		this.update({
			state: "stalled",
			...detached && { video: void 0 }
		});
	}
	blocked(soundBlocked) {
		this.update({ soundBlocked });
	}
	end() {
		this.update({
			state: "ended",
			audio: void 0,
			video: void 0,
			soundBlocked: false
		});
		this.listeners.clear();
	}
};
function watchTrack(value, ended) {
	const track = value;
	track?.addEventListener?.("ended", ended);
	if (track?.readyState === "ended") queueMicrotask(ended);
	return () => track?.removeEventListener?.("ended", ended);
}
function watchRoomTracks(media, mic, lost) {
	let active = true;
	const stopMic = watchTrack(mic, () => {
		if (active) lost();
	});
	let sound, picture;
	let stopAudio, stopVideo;
	const unsubscribe = media.subscribe(({ audio, video, state }) => {
		if (sound !== audio) {
			stopAudio?.();
			sound = audio;
			stopAudio = watchTrack(audio, () => {
				if (active && media.current.audio === audio) lost();
			});
		}
		if (picture !== video) {
			stopVideo?.();
			picture = video;
			stopVideo = watchTrack(video, () => {
				if (active && media.current.video === video) media.stalled(true);
			});
		}
		if (state === "ended" || stopAudio && !audio) queueMicrotask(() => {
			if (active && !media.current.audio) lost();
		});
	});
	return () => {
		active = false;
		unsubscribe();
		stopMic();
		stopAudio?.();
		stopVideo?.();
	};
}
function deadline(parent, ms) {
	const controller = new AbortController();
	const abort = () => controller.abort();
	const timer = setTimeout(abort, ms);
	if (parent?.aborted) abort();
	else parent?.addEventListener("abort", abort);
	return {
		signal: controller.signal,
		clear() {
			clearTimeout(timer);
			parent?.removeEventListener("abort", abort);
		}
	};
}
var Refused = class extends Error {};
async function prepareRecording(transport, session, options, media, timeoutMs) {
	const notice = session.recording_notice;
	if (!notice || !session.record_with) return;
	const uploads = new AbortController();
	const post = async (body) => {
		const request = transport.fetcher;
		const limit = deadline(uploads.signal, timeoutMs);
		try {
			const result = await request(transport.baseUrl + "/v1/voice-sessions/" + encodeURIComponent(session.voice_session) + "/recording", {
				method: "POST",
				headers: {
					Authorization: "Bearer " + transport.bearer(),
					"Content-Type": "application/json"
				},
				credentials: "omit",
				redirect: "error",
				signal: limit.signal,
				body: JSON.stringify(body)
			});
			if (result.status >= 400 && result.status < 500) throw new Refused("Voice recording refused");
			if (!result.ok) throw Error("Voice recording refused");
		} finally {
			limit.clear();
		}
	};
	if (session.record_with === "browser" && !media.recorder) {
		await post({ notice: "recorder_unavailable" });
		throw Error("Browser recording is unavailable in this app.");
	}
	let recorder;
	const expires = Date.parse(session.relay?.expires_at ?? "");
	const remaining = Number.isFinite(expires) ? expires - Date.now() - 2 * timeoutMs : timeoutMs;
	const { signal, clear } = deadline(options.signal, Math.max(0, Math.min(1e4, timeoutMs, remaining)));
	let interrupt;
	const timedOut = new Promise((_, reject) => {
		interrupt = () => reject(Error("Notice interrupted"));
		signal.addEventListener("abort", interrupt);
	});
	timedOut.catch(() => {});
	try {
		if (!options.showRecordingNotice || remaining <= 0 || signal.aborted) throw Error();
		await Promise.race([options.showRecordingNotice(notice), timedOut]);
		if (media.speakNotice && !options.audioMuted && !signal.aborted) try {
			await Promise.race([media.speakNotice(notice, signal), timedOut]);
		} catch {
			if (signal.aborted) throw Error();
			await Promise.race([options.showRecordingNotice(notice), timedOut]);
		}
		if (options.signal?.aborted) throw Error();
	} catch {
		await post({ notice: "failed" });
		return;
	} finally {
		clear();
		signal.removeEventListener("abort", interrupt);
	}
	if (session.record_with === "browser") {
		let index = 0, lost = false, until = 1e400;
		function loss() {
			if (!lost) {
				lost = true;
				uploads.abort();
				options.onRecordingLoss?.();
			}
		}
		async function upload(part) {
			for (let delay = 250;; delay = Math.min(delay * 2, 5e3)) {
				if (lost || Date.now() >= until) throw Error("Recording stopped");
				try {
					await post(part);
					return;
				} catch (error) {
					if (error instanceof Refused || lost || uploads.signal.aborted) throw error;
					await new Promise((resolve) => setTimeout(resolve, Math.min(delay, until - Date.now())));
				}
			}
		}
		try {
			const interval = session.recording_interval_ms;
			if (!interval || !Number.isSafeInteger(interval) || interval < 1) throw Error("Missing recording interval");
			let pending = Promise.resolve();
			const capture = media.recorder((pcm) => pending = pending.then(async () => {
				await upload({
					index,
					pcm
				});
				index++;
			}), interval, loss);
			let finishing;
			async function finish() {
				const graceMs = 2e4;
				until = Date.now() + graceMs;
				const cancel = setTimeout(() => uploads.abort(), graceMs);
				try {
					await capture.finish();
					await pending;
					if (!lost && index) await upload({ final_index: index });
				} catch (error) {
					loss();
					throw error;
				} finally {
					clearTimeout(cancel);
				}
			}
			recorder = {
				start: () => capture.start(),
				mute: (value) => capture.mute(value),
				finish: () => finishing ??= finish()
			};
		} catch {
			await post({ notice: "recorder_unavailable" });
			return;
		}
	}
	try {
		await post({ notice: "given" });
		return recorder;
	} catch (error) {
		await recorder?.finish();
		throw error;
	}
}
var FRAME_BOUNDS = {
	maxSide: 768,
	maxChars: 48e3
};
var FRAME_INTERVAL_MS = 1e3;
var JPEG_PREFIX = "data:image/jpeg;base64,";
function videoCapability(input) {
	const platform = input.platform;
	if (!platform) return void 0;
	if (input.rtcAnswered && platform.peer && shareSources(platform, "webrtc_track").length) return "webrtc_track";
	if (input.visualInput && platform.encoder && shareSources(platform, "snapshot").length) return "snapshot";
}
function shareSources(platform, transport) {
	return [
		...platform.camera ? ["camera"] : [],
		...platform.screen ? ["screen"] : [],
		...platform.file && transport === "snapshot" ? ["file"] : []
	];
}
function fitWithin(width, height, maxSide = FRAME_BOUNDS.maxSide) {
	const scale = Math.min(1, maxSide / Math.max(width, height, 1));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale))
	};
}
function frameWithinBounds(jpeg, bounds = FRAME_BOUNDS) {
	return typeof jpeg === "string" && jpeg.length > 23 && jpeg.length <= bounds.maxChars && jpeg.startsWith(JPEG_PREFIX);
}
function framePacer(intervalMs = FRAME_INTERVAL_MS) {
	let last = Number.NEGATIVE_INFINITY;
	return {
		due(now) {
			return now - last >= intervalMs;
		},
		wait(now) {
			return Math.max(0, intervalMs - (now - last));
		},
		sent(now) {
			last = now;
		}
	};
}
function open(platform, request) {
	if (typeof request === "object") {
		if (!platform.file) throw new Error("File sharing unavailable");
		return platform.file.open(request.file);
	}
	const source = request === "camera" ? platform.camera : platform.screen;
	if (!source) throw new Error("Video source unavailable");
	return source.open();
}
var sourceOf = (request) => typeof request === "object" ? "file" : request;
function sharing(platform, transport, hooks) {
	let current;
	let currentSource = null;
	let closed = false, generation = 0;
	const listeners = new Set();
	const emit = (source, reason) => {
		hooks.changed?.(source !== null);
		for (const listener of listeners) listener(source, reason);
	};
	const background = platform.lifecycle?.onBackground(() => {
		if (current && currentSource === "camera") release("background").catch(() => {});
	});
	async function release(reason) {
		const old = current;
		if (!old) return;
		current = void 0;
		currentSource = null;
		old.stop();
		emit(null, reason);
		await hooks.detach();
	}
	async function share(request) {
		if (closed) return;
		const attempt = ++generation;
		if (current) await release();
		if (!request || attempt !== generation) return;
		const next = await open(platform, request);
		if (attempt !== generation || closed) {
			next.stop();
			return;
		}
		current = next;
		currentSource = sourceOf(request);
		const stop = (reason) => {
			if (current === next) release(reason).catch(() => {});
		};
		next.onEnded(() => stop(currentSource === "file" ? "ended" : "permission"));
		try {
			await hooks.attach(next, stop);
			if (current === next) emit(sourceOf(request));
		} catch (error) {
			next.stop();
			if (current === next) current = void 0;
			throw error;
		}
	}
	return {
		transport,
		sources: shareSources(platform, transport),
		share,
		onChange(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		close() {
			if (closed) return;
			closed = true;
			generation++;
			background?.();
			const old = current;
			current = void 0;
			old?.stop();
			if (old) for (const listener of listeners) listener(null, "hangup");
			listeners.clear();
			hooks.closed?.();
		}
	};
}
function videoCall(platform, report, failed, googleEvent, onTracks, videoAllowed = !googleEvent) {
	if (!platform.peer) throw new Error("WebRTC unavailable");
	const peer = platform.peer(failed, googleEvent, onTracks, videoAllowed);
	return {
		...sharing(platform, "webrtc_track", {
			async attach(capture) {
				await peer.replace(capture.track ?? null);
			},
			detach: () => peer.replace(null),
			changed: report,
			closed: () => peer.close()
		}),
		peer
	};
}
function snapshotVideo(platform, send, options = {}) {
	const encoder = platform.encoder;
	if (!encoder) throw new Error("Frame encoder unavailable");
	const bounds = options.bounds ?? FRAME_BOUNDS;
	const now = options.now ?? (() => Date.now());
	const timers = options.timers ?? {
		set: (fn, ms) => setTimeout(fn, ms),
		clear: (handle) => clearTimeout(handle)
	};
	let timer;
	let run = 0;
	const halt = () => {
		run++;
		if (timer !== void 0) timers.clear(timer);
		timer = void 0;
	};
	return sharing(platform, "snapshot", {
		async attach(capture, stop) {
			halt();
			const mine = ++run;
			const pacer = framePacer(options.intervalMs);
			let inReview = false;
			const tick = async () => {
				timer = void 0;
				if (mine !== run) return;
				if (!inReview && pacer.due(now())) {
					inReview = true;
					let jpeg;
					try {
						jpeg = await encoder.jpeg(capture, bounds);
					} catch {
						inReview = false;
						if (mine === run) stop("failed");
						return;
					} finally {
						inReview = false;
					}
					if (mine !== run) return;
					if (jpeg !== null) {
						if (!frameWithinBounds(jpeg, bounds) || !send(jpeg)) return stop("failed");
						pacer.sent(now());
						if (capture.still) return stop("shared");
					}
				}
				if (mine === run) timer = timers.set(() => void tick(), Math.max(50, pacer.wait(now())));
			};
			await tick();
		},
		async detach() {
			halt();
		},
		closed: halt
	});
}
var SILENT = {
	person: 0,
	agent: 0
};
var FLOOR_DB = -56;
function loudness(rms) {
	if (!(rms > 0)) return 0;
	const level = (20 * Math.log10(rms) - FLOOR_DB) / 44;
	return Math.min(1, Math.max(0, level));
}
function rmsLevel(samples, full) {
	let sum = 0;
	for (let at = 0; at < samples.length; at++) {
		const value = samples[at] / full;
		sum += value * value;
	}
	return loudness(Math.sqrt(sum / samples.length));
}
var pcmLevel = (pcm) => rmsLevel(pcm, 32768);
var floatLevel = (samples) => rmsLevel(samples, 1);
var TEXT = 0;
var AUDIO = 1;
var encoder = new TextEncoder();
var decoder = new TextDecoder();
function encodeVoiceFrame(frame) {
	const body = typeof frame === "string" ? encoder.encode(frame) : frame;
	const out = new Uint8Array(body.byteLength + 1);
	out[0] = typeof frame === "string" ? TEXT : AUDIO;
	out.set(body, 1);
	return out;
}
function decodeVoiceFrame(payload) {
	if (payload.byteLength < 1) return null;
	if (payload[0] === TEXT) return decoder.decode(payload.subarray(1));
	if (payload[0] === AUDIO) return payload.slice(1);
	return null;
}
function encodeLength(length) {
	if (!Number.isInteger(length) || length < 0 || length > 0xfffffff) throw new Error("MQTT length out of range");
	const bytes = [];
	do {
		let byte = length % 128;
		length = Math.floor(length / 128);
		if (length > 0) byte |= 128;
		bytes.push(byte);
	} while (length > 0);
	return Uint8Array.from(bytes);
}
function decodeLength(buffer, at) {
	let value = 0;
	let multiplier = 1;
	for (let i = 0; i < 4; i++) {
		if (at + i >= buffer.byteLength) return null;
		const byte = buffer[at + i];
		value += (byte & 127) * multiplier;
		if ((byte & 128) === 0) return {
			value,
			size: i + 1
		};
		multiplier *= 128;
	}
	throw new Error("MQTT length malformed");
}
var utf8 = (value) => {
	const bytes = encoder.encode(value);
	if (bytes.byteLength > 65535) throw new Error("MQTT string too long");
	return concat([Uint8Array.from([bytes.byteLength >> 8, bytes.byteLength & 255]), bytes]);
};
function concat(parts) {
	const out = new Uint8Array(parts.reduce((n, part) => n + part.byteLength, 0));
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.byteLength;
	}
	return out;
}
var packet = (header, body) => concat([
	Uint8Array.of(header),
	encodeLength(body.byteLength),
	body
]);
function connectPacket(input) {
	let flags = 2;
	if (input.username !== void 0) flags |= 128;
	if (input.password !== void 0) flags |= 64;
	return packet(16, concat([
		utf8("MQTT"),
		Uint8Array.of(4, flags, input.keepAliveSeconds >> 8, input.keepAliveSeconds & 255),
		utf8(input.clientId),
		...input.username !== void 0 ? [utf8(input.username)] : [],
		...input.password !== void 0 ? [utf8(input.password)] : []
	]));
}
function subscribePacket(packetId, topic) {
	return packet(130, concat([
		Uint8Array.of(packetId >> 8, packetId & 255),
		utf8(topic),
		Uint8Array.of(0)
	]));
}
function publishPacket(topic, payload) {
	return packet(48, concat([utf8(topic), payload]));
}
var PINGREQ = Uint8Array.of(192, 0);
var DISCONNECT = Uint8Array.of(224, 0);
var MqttReader = class {
	buffer = new Uint8Array(0);
	push(chunk) {
		this.buffer = this.buffer.byteLength ? concat([this.buffer, chunk]) : chunk;
		const out = [];
		for (;;) {
			if (this.buffer.byteLength < 2) break;
			const length = decodeLength(this.buffer, 1);
			if (!length) break;
			const start = 1 + length.size;
			const end = start + length.value;
			if (this.buffer.byteLength < end) break;
			out.push(parse$2(this.buffer[0], this.buffer.subarray(start, end)));
			this.buffer = this.buffer.slice(end);
		}
		return out;
	}
};
function parse$2(header, body) {
	const type = header >> 4;
	if (type === 2) return {
		type: "connack",
		code: body[1] ?? 255
	};
	if (type === 9) return {
		type: "suback",
		packetId: body[0] << 8 | body[1],
		granted: body[2] ?? 128
	};
	if (type === 13) return { type: "pingresp" };
	if (type === 3) {
		const topicLength = body[0] << 8 | body[1];
		const topic = decoder.decode(body.subarray(2, 2 + topicLength));
		const qos = header >> 1 & 3;
		const from = 2 + topicLength + (qos > 0 ? 2 : 0);
		return {
			type: "publish",
			topic,
			payload: body.slice(from)
		};
	}
	return {
		type: "other",
		header
	};
}
var MqttLite = class {
	o;
	socket;
	reader = new MqttReader();
	nextId = 1;
	acks = new Map();
	connected;
	ping;
	lastHeard = Date.now();
	closedResolve;
	closed = new Promise((resolve) => this.closedResolve = resolve);
	isClosed = false;
	onMessage = () => {};
	constructor(options) {
		this.o = {
			keepAliveSeconds: 30,
			timeoutMs: 5e3,
			openSocket: (url, protocols) => new WebSocket(url, protocols),
			...options
		};
	}
	async connect() {
		try {
			await this.open();
		} catch (error) {
			this.close();
			throw error;
		}
	}
	async open() {
		const socket = this.o.openSocket(this.o.url, ["mqtt"]);
		this.socket = socket;
		socket.binaryType = "arraybuffer";
		socket.addEventListener("message", (event) => {
			this.lastHeard = Date.now();
			const data = event.data;
			const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
			if (!bytes) return;
			let packets;
			try {
				packets = this.reader.push(bytes);
			} catch {
				return this.close();
			}
			for (const one of packets) this.receive(one);
		});
		socket.addEventListener("close", () => this.gone());
		socket.addEventListener("error", () => this.gone());
		await this.within(new Promise((resolve, reject) => {
			socket.addEventListener("open", () => {
				this.connected = (code) => code === 0 ? resolve() : reject(new Error(`MQTT refused ${code}`));
				socket.send(connectPacket({
					clientId: this.o.clientId,
					keepAliveSeconds: this.o.keepAliveSeconds,
					...this.o.username !== void 0 ? { username: this.o.username } : {},
					...this.o.password !== void 0 ? { password: this.o.password } : {}
				}));
			});
			this.closed.then(() => reject(new Error("MQTT closed")));
		}));
		const every = this.o.keepAliveSeconds * 1e3 / 2;
		this.ping = setInterval(() => {
			if (Date.now() - this.lastHeard > this.o.keepAliveSeconds * 1500) return this.close();
			this.write(PINGREQ);
		}, every);
	}
	async subscribe(topic) {
		const id = this.nextId++ & 65535 || 1;
		if (await this.within(new Promise((resolve, reject) => {
			this.acks.set(id, resolve);
			this.closed.then(() => reject(new Error("MQTT closed")));
			this.write(subscribePacket(id, topic));
		})) === 128) throw new Error("MQTT subscription refused");
	}
	publish(topic, payload) {
		this.write(publishPacket(topic, payload));
	}
	close() {
		if (this.isClosed) return;
		try {
			this.write(DISCONNECT);
			this.socket?.close(1e3);
		} catch {}
		this.gone();
	}
	receive(one) {
		if (one.type === "connack") this.connected?.(one.code);
		else if (one.type === "suback") {
			this.acks.get(one.packetId)?.(one.granted);
			this.acks.delete(one.packetId);
		} else if (one.type === "publish") this.onMessage(one.topic, one.payload);
	}
	write(bytes) {
		if (this.isClosed || !this.socket || this.socket.readyState !== 1) return;
		this.socket.send(bytes);
	}
	gone() {
		if (this.isClosed) return;
		this.isClosed = true;
		if (this.ping) clearInterval(this.ping);
		this.closedResolve();
	}
	within(work) {
		let timer;
		return Promise.race([work, new Promise((_, reject) => {
			timer = setTimeout(() => reject(new Error("MQTT timed out")), this.o.timeoutMs);
		})]).finally(() => clearTimeout(timer));
	}
};
var CLOSE = "_close";
var CONNECT_WAIT_MS = 15e3;
var HELLO = "{\"type\":\"hello\"}";
function mqttVoiceSocket(relay, openSocket) {
	const listeners = new Map();
	const emit = (type, event) => {
		for (const listener of listeners.get(type) ?? []) listener(event);
	};
	let closed = false;
	let subscribed = false;
	let opened = false;
	const client = new MqttLite({
		url: relay.url,
		clientId: relay.client_id,
		username: "web",
		password: relay.token,
		timeoutMs: CONNECT_WAIT_MS,
		openSocket
	});
	const shut = (code) => {
		if (closed) return;
		closed = true;
		client.close();
		emit("close", { code });
	};
	client.onMessage = (topic, payload) => {
		if (topic !== relay.down || closed) return;
		const frame = decodeVoiceFrame(payload);
		if (frame === null) return;
		if (typeof frame === "string") {
			if (frame === HELLO) {
				if (!opened && subscribed) {
					opened = true;
					emit("open", {});
				}
				return;
			}
			if (frame.includes(CLOSE)) try {
				const message = JSON.parse(frame);
				if (message?.type === CLOSE) return shut(Number.isInteger(message.code) ? message.code : 1e3);
			} catch {}
			return emit("message", { data: frame });
		}
		const copy = new ArrayBuffer(frame.byteLength);
		new Uint8Array(copy).set(frame);
		emit("message", { data: copy });
	};
	client.closed.then(() => shut(1006));
	(async () => {
		try {
			await client.connect();
			await client.subscribe(relay.down);
			subscribed = true;
		} catch {
			if (!closed) emit("error", {});
			shut(1006);
		}
	})();
	return {
		binaryType: "arraybuffer",
		send(data) {
			if (closed) return;
			client.publish(relay.up, encodeVoiceFrame(typeof data === "string" ? data : new Uint8Array(data)));
		},
		close() {
			shut(1e3);
		},
		addEventListener(type, listener) {
			const set = listeners.get(type) ?? new Set();
			set.add(listener);
			listeners.set(type, set);
		}
	};
}
var VoiceProblem = class extends Error {
	name = "VoiceProblem";
	kind;
	constructor(kind) {
		super(kind);
		this.kind = kind;
	}
};
var HeldTyping = class {
	held = [];
	hold(text) {
		this.held = [...this.held, text];
	}
	deliver(into, back) {
		const texts = this.held;
		this.held = [];
		for (const text of texts) if (!into(text)) back(text);
	}
	giveBack(back) {
		this.deliver(() => false, back);
	}
};
var audioMutedKey = (agent) => "falcon-chat-audio-muted:" + agent;
function audioMutedRemembered(storage, agent) {
	try {
		return storage.getItem(audioMutedKey(agent)) === "true";
	} catch {
		return false;
	}
}
function rememberAudioMuted(storage, agent, muted) {
	try {
		if (muted) storage.setItem(audioMutedKey(agent), "true");
		else storage.removeItem(audioMutedKey(agent));
	} catch {}
}
var KEEPALIVE_MS = 2e4;
var HELLO_MS = 15e3;
var END_WAIT_MS = 2e3;
var RELAY_REFUSED = 4401;
async function startVoice(transport, options = {}, platform = {}) {
	const signal = options.signal;
	if (!options.textOnly || !signal || signal.aborted) return connectVoice(transport, options, platform);
	let timer;
	let onAbort;
	const cancelled = new Promise((_, reject) => {
		onAbort = () => {
			timer = setTimeout(() => reject(new VoiceProblem("not_available")), END_WAIT_MS);
		};
		signal.addEventListener("abort", onAbort, { once: true });
	});
	try {
		return await Promise.race([connectVoice(transport, options, platform), cancelled]);
	} finally {
		clearTimeout(timer);
		if (onAbort) signal.removeEventListener("abort", onAbort);
	}
}
async function connectVoice(transport, options, platform) {
	const textOnly = options.textOnly === true;
	const media = options.media ?? platform.media;
	if (!textOnly && !media) throw new VoiceProblem("not_supported");
	let microphone;
	if (textOnly) microphone = {
		onFrame() {},
		stop() {}
	};
	else try {
		microphone = await media.microphone();
	} catch (thrown) {
		throw thrown instanceof VoiceProblem ? thrown : microphoneProblem(thrown);
	}
	if (options.signal?.aborted) {
		microphone.stop();
		throw new VoiceProblem("not_available");
	}
	if (!textOnly) options.onMicrophone?.();
	let listening = true;
	const letGo = () => {
		if (!listening) return;
		listening = false;
		microphone.stop();
	};
	options.signal?.addEventListener("abort", letGo, { once: true });
	const slow = new AbortController();
	const patience = setTimeout(() => slow.abort(), HELLO_MS);
	let session;
	try {
		session = await begin(transport, options.voice, slow.signal, !textOnly && options.recordingNoticeAvailable === true && !!options.showRecordingNotice, textOnly);
	} catch (thrown) {
		letGo();
		throw thrown instanceof VoiceProblem ? thrown : new VoiceProblem("not_available");
	} finally {
		clearTimeout(patience);
	}
	const releaseSession = async (starting = false) => {
		const slow = new AbortController();
		const request = end(transport, session.voice_session, slow.signal).catch(() => void 0);
		if (!textOnly) return starting ? void 0 : request;
		let timer;
		const deadline = new Promise((resolve) => {
			timer = setTimeout(() => {
				slow.abort();
				resolve();
			}, END_WAIT_MS);
		});
		try {
			await Promise.race([request, deadline]);
		} finally {
			clearTimeout(timer);
		}
	};
	if (options.signal?.aborted) {
		letGo();
		await releaseSession(true);
		throw new VoiceProblem("not_available");
	}
	const relay = session.relay;
	if (!relay) {
		letGo();
		await releaseSession(true);
		throw new VoiceProblem("not_available");
	}
	let socket;
	let speaker;
	let recording;
	let flush;
	function finishRecording() {
		return flush ??= recording?.finish();
	}
	try {
		if (!textOnly && session.recording_notice && media) recording = await prepareRecording(transport, session, options, media, HELLO_MS);
		if (options.signal?.aborted) throw Error();
		socket = relay.transport === "mqtt" && relay.client_id && relay.up && relay.down && relay.token ? mqttVoiceSocket({
			url: relay.url,
			client_id: relay.client_id,
			up: relay.up,
			down: relay.down,
			token: relay.token
		}, options.openMqttSocket ?? platform.openMqttSocket ?? unavailableSocket) : (options.openSocket ?? platform.openSocket ?? unavailableSocket)(socketUrl(transport.baseUrl, relay.url, platform.pageUrl));
		try {
			socket.binaryType = "arraybuffer";
			speaker = textOnly ? {
				play() {},
				flush() {},
				close() {}
			} : media.speaker();
		} catch (error) {
			socket.close(1e3);
			throw error;
		}
	} catch {
		letGo();
		await finishRecording()?.catch(() => {});
		await releaseSession(true);
		if (!textOnly && session.recording_notice) {
			if (session.record_with === "browser" && !media?.recorder) throw new VoiceProblem("recorder_unavailable");
		}
		throw new VoiceProblem("connection");
	}
	return await new Promise((resolve, reject) => {
		const listeners = new Map();
		const emit = (event, value) => {
			for (const listener of listeners.get(event) ?? []) listener(value);
		};
		const loadRoom = options.loadRoom ?? platform.loadRoom;
		let remote;
		let room;
		let playout;
		let joining;
		let roomExpiry;
		let stopWatching;
		let leftRoom = false;
		function leaveRoom() {
			if (!remote || leftRoom) return;
			leftRoom = true;
			clearTimeout(roomExpiry);
			stopWatching?.();
			remote.end();
			try {
				playout?.close();
			} catch {}
			room?.leave().catch(() => {});
		}
		let state = "connecting";
		let muted = textOnly;
		let audioMuted = textOnly || options.audioMuted === true;
		let heard = 0;
		let rtcVideo = false, google = false, completed = false;
		let rtc;
		let snapshots;
		let appliedAnswer;
		let ready = false;
		let visualInput = false, typedInput = true;
		let finished = false;
		let replyOwed = false;
		let typedOut = [];
		let typedCount = 0;
		const setState = (next) => {
			if (state === next) return;
			state = next;
			emit("state", next);
		};
		let roundTripMs;
		let probed = false;
		const ping = () => socket.send(JSON.stringify({
			type: "ping",
			t: Math.round(clock()),
			...roundTripMs === void 0 ? {} : { rtt: roundTripMs }
		}));
		const keepalive = setInterval(() => {
			if (ready && !finished) ping();
		}, KEEPALIVE_MS);
		let directLimit;
		let relayTimeout;
		const watchRelay = () => {
			if (!google && !remote || finished || leftRoom) return;
			clearTimeout(relayTimeout);
			relayTimeout = setTimeout(() => fail("connection"), KEEPALIVE_MS * 3);
		};
		let stopping;
		let releaseStop;
		let terminalReceived = false;
		const completeDirect = () => {
			clearTimeout(directLimit);
			clearTimeout(relayTimeout);
			if (!google || completed) return;
			completed = true;
			try {
				rtc?.peer.sendEvent?.(JSON.stringify({ event_type: "interaction.complete" }));
			} catch {}
		};
		const hello = setTimeout(() => fail("connection"), HELLO_MS);
		const finish = (reason, seconds) => {
			if (finished) return;
			finished = true;
			leaveRoom();
			releaseStop?.();
			finishRecording()?.catch(() => {});
			clearInterval(keepalive);
			clearTimeout(hello);
			completeDirect();
			rtc?.close();
			snapshots?.close();
			if (!stopping) letGo();
			speaker.close();
			setState("ended");
			for (const { text } of typedOut) emit("returned", text);
			typedOut = [];
			emit("ended", {
				reason,
				seconds,
				replyOwed
			});
			try {
				socket.close(1e3);
			} catch {}
		};
		const fail = (kind, release = false) => {
			if (finished) return;
			if (ready && !stopping && (remote || release) && !terminalReceived) releaseSession(true);
			if (!ready) {
				finished = true;
				leaveRoom();
				finishRecording()?.catch(() => {});
				clearInterval(keepalive);
				clearTimeout(hello);
				completeDirect();
				rtc?.close();
				letGo();
				speaker.close();
				try {
					socket.close(1e3);
				} catch {}
				releaseSession(true).then(() => reject(new VoiceProblem(kind)));
				return;
			}
			emit("error", new VoiceProblem(kind));
			finish("disconnected", 0);
		};
		const endingRoom = () => {
			if (!remote || leftRoom || finished) return;
			if (!ready) return fail("connection");
			leaveRoom();
			letGo();
			finishRecording()?.catch(() => {});
			clearTimeout(relayTimeout);
			directLimit = setTimeout(() => fail("connection"), 15e3);
		};
		const call = {
			get remoteMedia() {
				return remote;
			},
			voiceSession: session.voice_session,
			voice: session.voice,
			maxSeconds: session.max_seconds,
			get state() {
				return state;
			},
			get muted() {
				return muted;
			},
			get audioMuted() {
				return audioMuted;
			},
			get textOnly() {
				return textOnly;
			},
			on(event, listener) {
				const set = listeners.get(event) ?? new Set();
				set.add(listener);
				listeners.set(event, set);
				return () => set.delete(listener);
			},
			mute(next) {
				if (textOnly) return;
				if (remote && microphone.roomTrack) microphone.roomTrack.enabled = !next;
				rtc?.peer.mute(next);
				recording?.mute(next);
				muted = next;
				if (next) heard = 0;
				if (ready && !finished) socket.send(JSON.stringify({
					type: "mute",
					muted: next
				}));
			},
			get video() {
				if (textOnly || finished || stopping) return void 0;
				return rtc && appliedAnswer && rtcVideo ? rtc : snapshots;
			},
			muteAudio(next) {
				if (textOnly) return;
				playout?.mute(next);
				rtc?.peer.muteAudio(next);
				audioMuted = next;
				if (next) speaker.flush();
				if (ready && !finished) socket.send(JSON.stringify({
					type: "audio_output",
					muted: next
				}));
			},
			levels() {
				if (finished) return SILENT;
				return {
					person: heard,
					agent: audioMuted ? 0 : speaker.level?.() ?? 0
				};
			},
			get typedInput() {
				return typedInput;
			},
			type(text) {
				const trimmed = text.trim();
				if (leftRoom || stopping || !typedInput || !ready || finished || !trimmed || trimmed.length > 2e3) return false;
				const id = "typed_" + String(++typedCount);
				typedOut = [...typedOut, {
					id,
					text: trimmed
				}];
				socket.send(JSON.stringify({
					type: "text",
					id,
					text: trimmed
				}));
				return true;
			},
			async stop() {
				if (finished) return;
				if (stopping) return stopping;
				if (recording) {
					call.mute(true);
					call.muteAudio(true);
					finishRecording()?.catch(() => {});
				}
				if (remote) {
					leaveRoom();
					letGo();
				}
				if (google && rtc) {
					stopping = new Promise((resolve) => {
						releaseStop = resolve;
					});
					rtc.peer.muteAudio(true);
					microphone.stop();
					rtc.share(null).catch(() => {});
					completeDirect();
					const stopRelay = setTimeout(() => {
						if (!finished && !terminalReceived) try {
							socket.send(JSON.stringify({ type: "stop" }));
						} catch {}
						rtc?.close();
					}, 750);
					const fallback = setTimeout(() => releaseStop?.(), 5e3);
					await stopping;
					clearTimeout(stopRelay);
					clearTimeout(fallback);
					if (!finished) {
						finish("ended_by_person", 0);
						await releaseSession();
					}
					return;
				}
				completeDirect();
				try {
					socket.send(JSON.stringify({ type: "stop" }));
				} catch {}
				rtc?.close();
				letGo();
				stopping = releaseSession();
				await stopping;
				finish("ended_by_person", 0);
			}
		};
		options.signal?.removeEventListener("abort", letGo);
		options.signal?.addEventListener("abort", () => {
			if (ready || finished) return;
			fail("not_available", true);
		}, { once: true });
		const sendFrame = (jpeg) => {
			if (!ready || finished || !visualInput || !frameWithinBounds(jpeg)) return false;
			socket.send(jpeg);
			return true;
		};
		microphone.onFrame((pcm) => {
			if (!ready || finished || muted) return;
			heard = pcmLevel(pcm);
			if (rtc || remote) return;
			socket.send(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength));
		});
		socket.addEventListener("open", () => {
			if (finished) return;
			try {
				socket.send(JSON.stringify({
					type: "start",
					ticket: relay.ticket,
					...loadRoom && microphone.roomTrack && { room: true },
					...!textOnly && microphone.video?.peer && {
						rtc: true,
						...microphone.video.googleWebRTC && { google_webrtc: true }
					}
				}));
			} catch {
				fail("connection");
			}
		});
		socket.addEventListener("error", () => fail("connection"));
		socket.addEventListener("close", (event) => {
			if (!finished) fail(event.code === RELAY_REFUSED ? "not_available" : "connection");
		});
		socket.addEventListener("message", async (event) => {
			if (finished) return;
			if (typeof event.data !== "string") {
				if (!audioMuted) speaker.play(new Uint8Array(event.data));
				return;
			}
			const message = parse$1(event.data);
			if (message === null) return;
			switch (message.type) {
				case "room_ending": return endingRoom();
				case "room": {
					const g = message.grant;
					const local = microphone.roomTrack;
					const remaining = message.remaining_ms;
					if (!local || !loadRoom || ready || remote || rtc || finished || !g?.publisher || !g.token || !Number.isSafeInteger(remaining) || remaining <= 0 || !(session.max_seconds > 0)) return fail("connection", true);
					const surface = remote = new RemoteMedia();
					const lost = () => {
						if (!leftRoom) fail("connection");
					};
					stopWatching = watchRoomTracks(surface, local, lost);
					roomExpiry = setTimeout(endingRoom, Math.min(remaining, session.max_seconds * 1e3));
					let audio;
					surface.subscribe(({ audio: track }) => {
						if (audio === track) return;
						audio = track;
						options.onDirectAudioTracks?.(track ? {
							local,
							remote: track
						} : null);
					});
					joining = (async () => {
						playout = microphone.playRemote?.(surface, audioMuted);
						const adapter = await loadRoom(g.network);
						if (finished) return adapter.leave();
						room = adapter;
						await adapter.join(g, local, surface, lost);
						if (!surface.current.audio && surface.current.state !== "ended") await new Promise((resolve) => {
							const off = surface.subscribe(({ audio, state }) => {
								if (!audio && state !== "ended") return;
								off();
								resolve();
							});
						});
					})();
					await joining.catch(() => fail("connection"));
					return;
				}
				case "rtc_offer_required":
					if (remote) return fail("connection");
					if (!microphone.video?.peer || ready || rtc || finished) return fail("connection");
					try {
						google = message.transport === "google_webrtc";
						rtcVideo = !google || message.video_allowed === true;
						if (google && !microphone.video.googleWebRTC) return fail("connection");
						if (google) {
							const remaining = message.remaining_ms ?? session.max_seconds * 1e3;
							if (!Number.isSafeInteger(remaining) || remaining <= 0 || !(session.max_seconds > 0)) return fail("connection");
							directLimit = setTimeout(() => {
								if (ready) finish("length_limit", session.max_seconds);
								else fail("connection");
							}, Math.min(remaining, session.max_seconds * 1e3));
						}
						rtc = videoCall(microphone.video, (active) => socket.send(JSON.stringify({
							type: "video",
							active
						})), () => {
							if (!stopping) fail("connection");
						}, google ? (json) => {
							if (finished) return;
							const event = parse$1(json);
							const t = event?.event_type;
							if (typeof t !== "string") return;
							if (stopping && ![
								"interaction.completed",
								"interaction.cancelled",
								"interaction.status_update",
								"usage_update"
							].includes(t)) return;
							if ([
								"error",
								"interaction.failed",
								"interaction.requires_reconnection"
							].includes(t)) return fail("connection");
							if ([
								"interaction.completed",
								"interaction.cancelled",
								"function_call",
								"output.transcript.start",
								"output.transcript.delta",
								"output.transcript.stop",
								"output.interrupted",
								"usage_update",
								"interaction.status_update"
							].includes(t)) {
								if (t === "interaction.completed" || t === "interaction.cancelled") {
									terminalReceived = true;
									completed = true;
								}
								socket.send(JSON.stringify({
									type: "google_event",
									event
								}));
							}
						} : void 0, google ? options.onDirectAudioTracks : void 0, rtcVideo);
						rtc.peer.muteAudio(audioMuted);
						rtc.peer.offer().then((sdp) => {
							if (!finished) socket.send(JSON.stringify({
								type: "rtc_offer",
								sdp
							}));
						}).catch(() => fail("connection"));
					} catch {
						fail("connection");
					}
					return;
				case "google_send":
					if (!google || !rtc?.peer.sendEvent || !appliedAnswer) return fail("connection");
					await appliedAnswer;
					if (finished || completed) return;
					try {
						completed = message.event?.event_type === "interaction.complete";
						rtc.peer.sendEvent(JSON.stringify(message.event));
					} catch {
						fail("connection");
					}
					return;
				case "rtc_answer":
					if (!rtc || appliedAnswer || ready || finished || typeof message.sdp !== "string") return fail("connection");
					appliedAnswer = rtc.peer.answer(message.sdp).catch(() => fail("connection"));
					return;
				case "ready":
					if (message.transport === "room" && !joining) return fail("connection", true);
					if (joining) {
						await joining.catch(() => fail("connection"));
						if (finished) return;
						if (!ready && !remote?.current.audio) return fail("connection");
					}
					if (rtc && !ready) {
						if (!appliedAnswer) return fail("connection");
						await appliedAnswer;
						if (finished) return;
					}
					typedInput = message.typedInput !== false;
					visualInput = message.visualInput === true;
					if (videoCapability({
						rtcAnswered: false,
						visualInput,
						platform: microphone.video
					}) === "snapshot") snapshots ??= snapshotVideo(microphone.video, sendFrame);
					else {
						snapshots?.close();
						snapshots = void 0;
					}
					if (ready) {
						if (muted) socket.send(JSON.stringify({
							type: "mute",
							muted: true
						}));
						if (audioMuted) socket.send(JSON.stringify({
							type: "audio_output",
							muted: true
						}));
						return;
					}
					try {
						recording?.start();
						if (remote) socket.send(JSON.stringify({ type: "room_joined" }));
					} catch {
						return fail("recorder_unavailable");
					}
					try {
						ping();
						if (audioMuted) socket.send(JSON.stringify({
							type: "audio_output",
							muted: true
						}));
					} catch {
						return fail("connection");
					}
					if (finished) return;
					ready = true;
					watchRelay();
					clearTimeout(hello);
					setState("listening");
					resolve(call);
					return;
				case "state":
					if ([
						"listening",
						"thinking",
						"speaking"
					].includes(message.state)) setState(message.state);
					return;
				case "pong":
					if (typeof message.t === "number" && Number.isFinite(message.t)) {
						watchRelay();
						roundTripMs = Math.max(0, Math.round(clock() - message.t));
						if (!probed && !finished) {
							probed = true;
							ping();
						}
					}
					return;
				case "interrupt":
					speaker.flush();
					return;
				case "caption":
					emit("caption", {
						from: message.from === "agent" ? "agent" : "person",
						id: String(message.id),
						text: String(message.text),
						final: message.final === true
					});
					return;
				case "text_refused": {
					if (message.source === "posted") return;
					const refused = typedOut.find((one) => one.id === message.id);
					if (refused === void 0) return;
					typedOut = typedOut.filter((one) => one !== refused);
					emit("returned", refused.text);
					return;
				}
				case "turn":
					if (message.from === "agent") replyOwed = false;
					else if (message.typed === true) {
						typedOut = typedOut.slice(1);
						replyOwed = true;
					}
					emit("turn", {
						from: message.from === "agent" ? "agent" : "person",
						id: String(message.id),
						text: String(message.text),
						...message.from === "agent" && typeof message.captionId === "string" ? { captionId: message.captionId } : {},
						...message.typed === true ? { typed: true } : {}
					});
					return;
				case "ended":
					if (!ready) return fail("not_available");
					finish(message.reason ?? "disconnected", Number(message.seconds) || 0);
					return;
			}
		});
	});
}
async function begin(transport, voice, signal, supportsNotice, textOnly = false) {
	const answer = await (0, transport.fetcher)(transport.baseUrl + "/v1/voice-sessions", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + transport.bearer(),
			"Content-Type": "application/json"
		},
		credentials: "omit",
		signal,
		body: JSON.stringify({
			conversation: transport.conversation(),
			...textOnly && { text_only: true },
			...supportsNotice && { supports_recording_notice: true },
			...voice === void 0 ? {} : { voice }
		})
	});
	if (!answer.ok) throw new VoiceProblem("not_available");
	return await answer.json();
}
async function end(transport, id, signal) {
	await (0, transport.fetcher)(transport.baseUrl + "/v1/voice-sessions/" + encodeURIComponent(id) + "/end", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + transport.bearer(),
			"Content-Type": "application/json"
		},
		credentials: "omit",
		signal,
		body: "{}"
	});
}
function unavailableSocket() {
	throw new VoiceProblem("not_supported");
}
function socketUrl(baseUrl, relay, pageUrl) {
	if (/^wss?:\/\//.test(relay)) return relay;
	return new URL(baseUrl || pageUrl || "http://localhost", pageUrl).origin.replace(/^http/, "ws") + relay;
}
function microphoneProblem(thrown) {
	const name = thrown?.name ?? "";
	if (name === "NotAllowedError" || name === "SecurityError") return new VoiceProblem("microphone_denied");
	if (name === "NotFoundError" || name === "OverconstrainedError") return new VoiceProblem("no_microphone");
	return new VoiceProblem("not_supported");
}
function clock() {
	return typeof performance !== "undefined" ? performance.now() : Date.now();
}
function parse$1(data) {
	try {
		const value = JSON.parse(data);
		return value && typeof value === "object" ? value : null;
	} catch {
		return null;
	}
}
function variableHeader(name) {
	return "Falcon-Var-" + name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2").split(/[-_\s]+/).filter(Boolean).map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join("-");
}
var VARIABLE_HEADER_BYTES = 1024;
var VARIABLE_INPUT_BYTES = 8192;
function varHeaders(vars) {
	const headers = {};
	const names = new Map();
	let total = 0;
	for (const [name, value] of Object.entries(vars)) {
		if (value === void 0) continue;
		const header = variableHeader(name);
		const key = header.toLowerCase();
		if (!/^falcon-var-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) throw new TypeError(`"${name}" cannot be the name of a variable.`);
		const other = names.get(key);
		if (other !== void 0) throw new TypeError(`"${other}" and "${name}" are the same variable.`);
		if (![
			"string",
			"number",
			"boolean"
		].includes(typeof value) || typeof value === "number" && !Number.isFinite(value)) throw new TypeError(`The variable "${name}" must be a string, a number or a boolean.`);
		let text;
		try {
			text = encodeURIComponent(String(value));
		} catch {
			throw new TypeError(`The variable "${name}" is not valid text.`);
		}
		if (text.length > 1024) throw new RangeError(`The variable "${name}" is over ${VARIABLE_HEADER_BYTES} bytes once encoded.`);
		total += text.length;
		if (total > 8192) throw new RangeError(`The variables are over ${VARIABLE_INPUT_BYTES} bytes together once encoded.`);
		names.set(key, name);
		headers[header] = text;
	}
	return {
		headers,
		names
	};
}
function ignoredVars(answer, sent) {
	return (answer.headers.get("Falcon-Ignored-Vars") ?? "").split(",").flatMap((header) => sent.names.get(header.trim().toLowerCase()) ?? []);
}
function takeVars(vars) {
	const own = Object.freeze({ ...vars });
	varHeaders(own);
	return own;
}
var NO_VARS = Object.freeze({});
var ChatProblem = class extends Error {
	name = "ChatProblem";
};
var ChatOver = class extends ChatProblem {};
var PersonChanged = class extends ChatProblem {
	visitorToken;
	constructor(visitorToken) {
		super("No session.");
		this.visitorToken = visitorToken;
	}
};
var CHAT_ENDED = "conversation_ended";
var PERSON_CHANGED = "chat_person_changed";
var RESUME_AFTER_MS = 1e3;
var MAX_QUIET_RESUMES = 60;
function accepts(type, entry) {
	const kind = chatUploadKind(type);
	if (kind === "audio") return entry?.accept_audio === true;
	return kind === "images" ? entry?.accept_images ?? true : kind === "pdfs" && !entry;
}
function chatUploadAccept(entry) {
	return Object.keys(CHAT_UPLOAD_TYPES).filter((type) => accepts(type, entry)).join(",");
}
function isChatAudio(type) {
	return chatUploadKind(type) === "audio";
}
var SCAN_TRIES = 20;
var SCAN_WAIT_MS = 3e3;
var waitForRetry = (ms) => new Promise((done) => setTimeout(done, ms));
var RENEW_BEFORE_MS = 3e4;
async function connect(options) {
	const base = options.baseUrl ?? "";
	const call = options.fetcher;
	const listeners = new Map();
	const emit = (event, ...value) => {
		for (const listener of listeners.get(event) ?? []) listener(...value);
	};
	const mark = personMark(options.agent);
	let from = options;
	let vars = takeVars(options.vars ?? NO_VARS);
	let arriving;
	const untoldVars = [];
	const toldVars = new Set();
	const notTaken = (kind, among) => {
		const names = among.filter((name) => !toldVars.has(kind + name));
		if (names.length === 0) return;
		for (const name of names) toldVars.add(kind + name);
		if (listeners.get("vars")?.size) emit("vars", {
			kind,
			names
		});
		else untoldVars.push({
			kind,
			names
		});
	};
	const startWith = async (how, proof) => {
		const own = vars;
		const sent = varHeaders(own);
		try {
			return await start(call, base, how, void 0, proof, sent, (names) => notTaken("ignored", names));
		} catch (problem) {
			if (!(problem instanceof VarsRefused)) throw problem;
			const next = await start(call, base, how, void 0, proof);
			if (vars === own) vars = NO_VARS;
			notTaken("refused", [...sent.names.values()]);
			return next;
		}
	};
	let apart = false;
	const partFrom = ({ visitorToken: token }) => {
		const { resume: _r, after: _a, visitorId: _v, visitorToken: _t, ...rest } = options;
		from = {
			...rest,
			...token ? { visitorToken: token } : {}
		};
	};
	let held = await startWith(options).catch(async (problem) => {
		if (!(problem instanceof PersonChanged)) throw problem;
		partFrom(problem);
		apart = true;
		vars = NO_VARS;
		return await startWith(from).catch(() => {
			throw problem;
		});
	});
	let authority = {
		bearer: held.session,
		messages: new AbortController()
	};
	const calls = new Set();
	let identifying;
	let unsure = false;
	let tried;
	let spare = null;
	let rejoined = held.resumed ?? (from.resume !== void 0 && options.session === void 0);
	let visitorToken = held.visitor_token ?? (rejoined ? options.visitorToken : void 0);
	let sentVisitorToken = false;
	let proven = rejoined && options.proven?.conversation === held.conversation ? options.proven : void 0;
	const keyOf = (proof) => personKey(options.agent, proof);
	const known = options.keptVisitorId || options.visitorId;
	const anotherVisitor = !!known && !!held.visitor_id && held.visitor_id !== known;
	let owner = proven !== void 0 ? {
		person: keyOf(proven.proof),
		named: true,
		confirmed: true
	} : apart || anotherVisitor && !rejoined ? NOBODY : anotherVisitor ? SOMEBODY : readOwner(options.owner?.read());
	if (owner.person === "" && held.identity?.state === "established") owner = SOMEBODY;
	const ownerNow = () => {
		if (held.session !== "" && options.owner !== void 0 && !gone) owner = readOwner(options.owner.read());
		return owner;
	};
	const keepOwner = (next) => {
		owner = next;
		if (held.session !== "" && !gone) options.owner?.write(writeOwner(next));
	};
	let named = owner.person;
	const name = (person, still = false) => {
		if (person === named) return;
		named = person;
		emit("named", person, still);
	};
	const judge = (who, heard) => {
		const { chat, owner: next } = whoseChat(ownerNow(), who, heard);
		if (chat !== "new" && writeOwner(next) !== writeOwner(owner)) keepOwner(next);
		if (chat === "hide") {
			unsure = true;
			stopCalls();
		}
		return {
			chat,
			next
		};
	};
	const holdSession = (next) => {
		if (next.conversation !== held.conversation) {
			pause();
			if (renewAt !== null) clearTimeout(renewAt);
			authority.messages.abort();
			authority = {
				bearer: next.session,
				messages: new AbortController()
			};
			rejoined = false;
			ending = null;
			renewalFailures = 0;
			visitorToken = void 0;
			sentVisitorToken = unsure = false;
			proven = void 0;
			spare = null;
			after = void 0;
			completed.clear();
			visitorLines.clear();
			earlyFinal.clear();
			unfinished.clear();
			unanswered = failures = quietResumes = 0;
			if (resumeAt !== null) clearTimeout(resumeAt);
			resumeAt = null;
		} else moveVisitor(next);
		visitorToken = next.visitor_token ?? visitorToken;
		held = next;
		authority.bearer = next.session;
	};
	let untoldMoved = "";
	const moveVisitor = (to) => {
		const { visitor_id, visitor_token } = to;
		if (!visitor_id || !visitor_token || !held.visitor_id || visitor_id === held.visitor_id) return;
		held = {
			...held,
			visitor_id
		};
		visitorToken = visitor_token;
		spare = null;
		mark.take(options.randomUUID());
		if (!handed) untoldMoved = held.conversation;
		emit("moved");
		keepOwner(SOMEBODY);
		name(SOMEBODY.person, true);
	};
	if (rejoined && anotherVisitor) {
		mark.take(options.randomUUID());
		untoldMoved = held.conversation;
	}
	let after = rejoined ? options.after : void 0;
	const completed = new Set(after === void 0 ? [] : [after]);
	const visitorLines = new Map();
	const earlyFinal = new Map();
	let sendsAwaitingAck = 0;
	const finalizeVisitor = (serverId, final) => {
		const id = visitorLines.get(serverId);
		if (id !== void 0) {
			visitorLines.delete(serverId);
			emit("visitorFinal", {
				id,
				...final
			});
		} else if (sendsAwaitingAck > 0) earlyFinal.set(serverId, final);
	};
	let stream = null;
	let live = false;
	let closed = false;
	let gone = false;
	let renewAt = null;
	let opening = 0;
	const unfinished = new Set();
	let unanswered = 0;
	let resumeAt = null;
	let quietResumes = 0;
	let failures = 0;
	const owed = () => unfinished.size > 0 || unanswered > 0;
	const progress = (id) => {
		if (!unfinished.has(id)) quietResumes = failures = 0;
		unfinished.add(id);
	};
	let over = null;
	let untold = false;
	let ending = null;
	let paused = false;
	let unwatch;
	const pause = () => {
		live = false;
		opening++;
		stream?.close();
		stream = null;
	};
	let unmark;
	const halt = () => {
		closed = true;
		if (renewAt !== null) clearTimeout(renewAt);
		if (resumeAt !== null) clearTimeout(resumeAt);
		pause();
	};
	const stop = () => {
		gone = true;
		unwatch?.();
		unmark?.();
		halt();
	};
	const finished = (end) => {
		if (over !== null) return over;
		over = end;
		halt();
		untold = !listeners.get("ended")?.size;
		emit("ended", end);
		return end;
	};
	const stopCalls = () => {
		for (const cancel of calls) cancel();
		calls.clear();
	};
	const discard = () => {
		vars = NO_VARS;
		holdSession({
			session: "",
			conversation: "",
			expiresAt: ""
		});
	};
	const changed = () => new ChatProblem("The chat has changed. Please try again.");
	function checkTab() {
		if (gone || !mark.moved()) return;
		stop();
		over = null;
		finished({ reason: "person_changed" });
		discard();
		stopCalls();
	}
	const available = () => {
		checkTab();
		return !closed && !!held.session;
	};
	const stopped = (own) => {
		checkTab();
		return own !== authority || !own.bearer || own.messages.signal.aborted || over !== null || mark.moved();
	};
	const replace = (to, next, refused = false) => {
		if (gone) return;
		if (held.session && !refused) mark.take(options.randomUUID());
		over = null;
		closed = untold = false;
		const kept = next && !held.session ? vars : NO_VARS;
		if (next) holdSession(next);
		else discard();
		vars = arriving ?? kept;
		owner = to;
		try {
			emit("replaced", held.conversation, refused);
		} finally {
			stopCalls();
			keepOwner(to);
		}
	};
	const scheduleRenewal = () => {
		if (!held.session || closed) return;
		if (renewAt !== null) clearTimeout(renewAt);
		const wait = Date.parse(held.expiresAt) - Date.now() - RENEW_BEFORE_MS;
		if (Number.isNaN(wait)) return;
		renewAt = setTimeout(() => {
			renew();
		}, Math.max(0, wait));
	};
	const lapsed = () => Date.parse(held.expiresAt) <= Date.now();
	let toldLapsed = false;
	let handed = false;
	const ranOut = () => {
		if (options.watchForeground === void 0 || !lapsed()) return false;
		if (resumeAt !== null) clearTimeout(resumeAt);
		resumeAt = null;
		if (handed && !toldLapsed) {
			toldLapsed = true;
			emit("lapsed");
		}
		return true;
	};
	let renewalFailures = 0;
	const renew = async () => {
		if (!available() || paused || ranOut()) return;
		const before = held;
		try {
			const next = await start(call, base, options, before);
			if (!available() || before !== held) return;
			if (next.conversation !== before.conversation) throw changed();
			holdSession(next);
			renewalFailures = 0;
			scheduleRenewal();
			emit("answering", held.answering_identity ?? null);
		} catch (problem) {
			if (!available() || before !== held) return;
			if (problem instanceof PersonChanged) return startApart(problem);
			if (problem instanceof ChatOver) {
				finished({ reason: "ended" });
				return;
			}
			if (closed) return;
			const delay = RESUME_AFTER_MS * 2 ** Math.min(renewalFailures++, 4);
			if (owed() && Date.now() + delay < Date.parse(held.expiresAt)) {
				renewAt = setTimeout(() => void renew(), delay);
				return;
			}
			emit("error", said(problem));
			emit("state", "failed");
		}
	};
	const resumeReply = (broken) => {
		if (closed || !owed() || quietResumes >= MAX_QUIET_RESUMES) return false;
		if (resumeAt !== null) clearTimeout(resumeAt);
		quietResumes++;
		const delay = broken ? RESUME_AFTER_MS * 2 ** Math.min(failures++, 4) : RESUME_AFTER_MS;
		resumeAt = setTimeout(() => {
			resumeAt = null;
			if (!closed && !live && owed()) listen();
		}, delay);
		return true;
	};
	const listen = async () => {
		if (paused || !available() || ranOut()) return;
		stream?.close();
		stream = null;
		const mine = ++opening;
		live = true;
		emit("state", "connecting");
		let url;
		try {
			const own = authority;
			const issued = await ticket(call, base, held, options);
			if (own === authority && available()) moveVisitor(issued);
			url = base + issued.stream_url;
		} catch (problem) {
			if (mine !== opening) return;
			live = false;
			if (problem instanceof PersonChanged) return startApart(problem);
			if (problem instanceof ChatOver) {
				finished({ reason: "ended" });
				return;
			}
			if (resumeReply(true)) return;
			emit("error", said(problem));
			emit("state", "failed");
			return;
		}
		if (mine !== opening || closed) return;
		const source = (options.openStream ?? ((at, from) => openEventStream(at, call, options.readStream, options.withCredentials === true ? "include" : "omit", from)))(url, after);
		const current = () => available() && mine === opening;
		source.addEventListener("open", () => {
			if (current()) emit("state", "open");
		});
		source.addEventListener("ended", () => {
			if (!current()) return;
			live = false;
			failures = 0;
			resumeReply(false);
		});
		source.addEventListener("delta", (event) => {
			if (!current()) return;
			const delta = parse(event.data);
			if (delta === null || completed.has(delta.id)) return;
			progress(delta.id);
			emit("delta", delta);
		});
		source.addEventListener("replace", (event) => {
			if (!current()) return;
			const swap = parse(event.data);
			if (swap === null || completed.has(swap.id)) return;
			progress(swap.id);
			emit("replace", swap);
		});
		source.addEventListener("message", (event) => {
			if (!current()) return;
			const reply = parse(event.data);
			if (reply === null || completed.has(reply.id)) return;
			completed.add(reply.id);
			unfinished.delete(reply.id);
			unanswered = Math.max(0, unanswered - 1);
			failures = 0;
			quietResumes = 0;
			after = reply.id;
			const final = reply.visitor;
			if (typeof final?.id === "string" && (final.text === void 0 || final.text === null || typeof final.text === "string")) finalizeVisitor(final.id, final.text === void 0 ? {} : { text: final.text });
			const media = replyFilesOf(reply.files);
			const quickReplies = Array.isArray(reply.quick_replies) ? [...new Set(reply.quick_replies.filter((line) => typeof line === "string" && line.trim().length > 0 && line.length <= 240 && [...line].length <= 120))].slice(0, 24) : [];
			emit("message", {
				id: reply.id,
				from: "agent",
				text: reply.text,
				done: true,
				...media.length === 0 ? {} : { media },
				...Array.isArray(reply.choices) ? { choices: reply.choices.filter((c) => typeof c?.id === "string" && typeof c.label === "string") } : {},
				...quickReplies.length ? { quickReplies } : {}
			});
		});
		source.addEventListener("error", () => {
			if (!current()) return;
			live = false;
			if (!resumeReply(true)) emit("state", "failed");
		});
		stream = source;
	};
	const reopen = async () => {
		if (!available() || paused || ranOut()) return;
		renewalFailures = quietResumes = failures = 0;
		scheduleRenewal();
		await listen();
	};
	function check(work) {
		const first = !identifying;
		let outcome = "failed";
		const run = async () => {
			try {
				if (await work()) outcome = "passed";
			} catch (problem) {
				if (problem instanceof ProofRefused && !held.session) outcome = "refused";
				throw problem;
			}
		};
		const pending = (identifying ?? Promise.resolve()).then(run, run);
		identifying = pending;
		const settled = () => {
			if (identifying !== pending) return;
			identifying = void 0;
			emit("identifying", false, unsure ? "unknown" : outcome);
		};
		pending.then(settled, settled);
		if (first) emit("identifying", true);
		return pending;
	}
	function startApart(refusal) {
		const own = authority;
		const theirs = owner.person;
		const forget = () => {
			if (named === theirs) name("");
		};
		if (!identifying && !gone) forget();
		check(async () => {
			if (lost()) return false;
			if (own !== authority) return true;
			forget();
			const before = held.conversation;
			partFrom(refusal);
			tried = void 0;
			apart ||= !handed;
			replace(NOBODY, void 0, true);
			return begin(before, NOBODY);
		}).catch(() => void 0);
	}
	const lost = () => {
		checkTab();
		if (gone && over?.reason === "person_changed") throw new ChatOver("This chat has ended.");
		return gone;
	};
	const claim = async (proof) => {
		if (over === null) try {
			return await prove(call, base, held, proof);
		} catch (problem) {
			if (!(problem instanceof ChatOver) || gone) throw problem;
			finished({ reason: "ended" });
		}
		if (options.session !== void 0) throw new ChatProblem("That sign-in was not accepted.");
		if (!visitorToken) return "unknown";
		if (spare === null || Date.parse(spare.expiresAt) <= Date.now()) {
			const { resume: _over, ...fresh } = from;
			try {
				spare = await start(call, base, {
					...fresh,
					visitorToken
				});
			} catch (problem) {
				if (problem instanceof PersonChanged) return "other";
				throw problem instanceof ChatOver ? problem : new ProofUnknown();
			}
		}
		if (!spare.visitor_id || spare.visitor_id !== held.visitor_id) return "unknown";
		try {
			return await prove(call, base, spare, proof);
		} catch (problem) {
			if (problem instanceof ChatOver) spare = null;
			throw problem;
		}
	};
	const take = async (next, to) => {
		if (next.conversation !== held.conversation) replace(to, next);
		else holdSession(next);
		scheduleRenewal();
		await listen();
		if (available() && held.identity) emit("identity", held.identity);
		return true;
	};
	const startApartFor = (to) => {
		partFrom(new PersonChanged());
		tried = void 0;
		unsure = false;
		replace(to);
	};
	const begin = async (before, to, proof) => {
		const next = await startWith(from, proof).catch((problem) => {
			if (proof === void 0 && problem instanceof PersonChanged) partFrom(problem);
			if (problem instanceof ProofRefused && !held.session) startApartFor(to);
			throw problem;
		});
		if (lost()) return false;
		if (!next.session || !next.conversation || next.conversation === before || next.resumed) throw changed();
		return take(next, to);
	};
	const signIn = async (proof, theirVars) => {
		const who = keyOf(proof);
		arriving = theirVars;
		try {
			if (!await identify(proof, who)) return false;
			if (theirVars !== void 0 && !gone) vars = theirVars;
		} catch (problem) {
			if (gone) throw problem;
			const silent = problem instanceof ProofUnknown;
			if (!held.session) unsure ||= silent;
			else {
				judge(who, silent ? "unanswered" : "refused");
				if (!silent && !unsure && named === who && owner.person !== who) name(owner.person, true);
			}
			throw problem;
		} finally {
			arriving = void 0;
		}
		unsure = false;
		judge(who, "accepted");
		proven = {
			conversation: held.conversation,
			proof
		};
		return true;
	};
	const identify = async (proof, who) => {
		if (lost()) return false;
		const before = held.conversation;
		const { owner: theirs } = whoseChat(ownerNow(), who, "other");
		if (held.session ? judge(who, "asked").chat === "new" : owner.person !== "" && owner.person !== who) replace(theirs);
		if (!held.session) {
			owner = theirs;
			vars = arriving ?? vars;
		}
		tried = proof;
		if (typeof proof === "string" && proof === proven?.proof && held.session && over === null && !unsure) {
			if (held.identity) emit("identity", held.identity);
			return true;
		}
		let next;
		if (typeof proof !== "string") {
			next = await proof();
			if (lost()) return false;
			if (over !== null && next.conversation === held.conversation) throw new ChatOver("This chat has ended.");
		} else {
			const found = held.session ? await claim(proof) : "unknown";
			if (lost()) {
				if (found === "other") authority.messages.abort();
				return false;
			}
			if (typeof found !== "string") {
				if (over !== null) {
					const { identity, visitor_token } = found;
					holdSession({
						...held,
						...identity && { identity },
						...visitor_token && { visitor_token }
					});
				} else if (found.conversation === before) {
					holdSession({
						...held,
						...found,
						session: held.session,
						expiresAt: held.expiresAt
					});
					scheduleRenewal();
				}
				if (found.conversation === before || over !== null) {
					if (held.identity) emit("identity", held.identity);
					return true;
				}
				next = found;
			} else {
				if (found === "other") replace(theirs);
				return begin(before, theirs, proof);
			}
		}
		return take(next, theirs);
	};
	if (!available()) throw changed();
	unmark = mark.watch(checkTab);
	unwatch = options.watchForeground?.((active) => {
		checkTab();
		if (gone || paused !== active) return;
		paused = !active;
		if (paused) return pause();
		if (!available() || ranOut()) return;
		scheduleRenewal();
		listen();
	});
	await listen();
	if (identifying) await identifying.catch(() => void 0);
	if (!held.session) throw apart ? new PersonChanged() : changed();
	handed = true;
	keepOwner(owner);
	let untoldApart = apart;
	scheduleRenewal();
	return {
		get conversation() {
			return held.conversation;
		},
		get lapsed() {
			return lapsed();
		},
		get visitorId() {
			return held.visitor_id ?? "";
		},
		get visitorToken() {
			return visitorToken ?? "";
		},
		get resume() {
			return held.resume_token ?? "";
		},
		get rejoined() {
			return rejoined;
		},
		get apart() {
			return apart;
		},
		get answering() {
			return held.answering_identity ?? null;
		},
		on(event, listener) {
			const set = listeners.get(event) ?? new Set();
			set.add(listener);
			listeners.set(event, set);
			if (event === "vars" && untoldVars.length > 0) {
				const problems = untoldVars.splice(0);
				queueMicrotask(() => {
					for (const problem of problems) listener(problem);
				});
			}
			if (event === "ended" && untold) {
				untold = false;
				queueMicrotask(() => {
					if (over !== null && set.has(listener)) listener(over);
				});
			}
			if (event === "moved" && untoldMoved !== "") {
				const moved = untoldMoved;
				untoldMoved = "";
				queueMicrotask(() => {
					if (moved === held.conversation) listener();
				});
			}
			if (event === "replaced" && untoldApart) {
				untoldApart = false;
				const { conversation } = held;
				queueMicrotask(() => {
					if (conversation === held.conversation) listener(conversation, true);
				});
			}
			return () => set.delete(listener);
		},
		async send(message, visitorLineId) {
			const session = held;
			const conversation = session.conversation;
			const own = authority;
			if (identifying || unsure) throw changed();
			const check = () => {
				if (stopped(own)) throw changed();
			};
			check();
			const checked = async () => {
				while (identifying) await identifying.catch(() => void 0);
				check();
			};
			const outgoing = typeof message === "string" ? { text: message } : message;
			const { context } = outgoing;
			const carried = vars;
			let sentVars = varHeaders(Object.fromEntries(Object.entries({
				...vars,
				...outgoing.vars
			}).filter(([name]) => !(context && Object.hasOwn(context, name)))));
			const attachments = [];
			const audioLimit = (outgoing.files ?? []).some((file) => isChatAudio(file.type)) ? audioLimitFor(options.uploadEntry) : void 0;
			for (const file of outgoing.files ?? []) attachments.push({ upload_id: await upload(call, base, {
				...session,
				session: own.bearer
			}, file, options.encodeBase64, checked, options.uploadEntry) });
			if (attachments.length > 0) await checked();
			const body = {
				text: outgoing.text,
				...outgoing.choiceId ? { choice_id: outgoing.choiceId } : {},
				conversation
			};
			if (!sentVisitorToken && visitorToken) body["visitor_token"] = visitorToken;
			if (attachments.length > 0) body["attachments"] = attachments;
			if (outgoing.context !== void 0) body["context"] = outgoing.context;
			let key = options.randomUUID();
			const payload = JSON.stringify(body);
			const post = async () => {
				while (identifying) await identifying.catch(() => void 0);
				check();
				return call(base + "/v1/agents/" + options.agent + "/messages", {
					method: "POST",
					headers: {
						Authorization: "Bearer " + own.bearer,
						"Content-Type": "application/json",
						"Idempotency-Key": key,
						...sentVars.headers
					},
					body: payload,
					signal: own.messages.signal
				});
			};
			unanswered++;
			failures = 0;
			quietResumes = 0;
			if (visitorLineId !== void 0) sendsAwaitingAck++;
			try {
				let retried = false;
				const submit = async () => {
					const answer = await post();
					if (answer.status !== 409 || retried) return answer;
					retried = true;
					await waitForRetry(50 + Math.floor(Math.random() * 100));
					if (stopped(own)) return answer;
					return post();
				};
				const attempt = () => attachments.length ? sendWithScan(submit, waitForRetry) : submit();
				let answer = await attempt();
				let refused = answer.ok ? null : await refusedAnswer(answer, audioLimit);
				const { names } = sentVars;
				if (refused !== null && names.size > 0 && [400, 403].includes(answer.status) && !(refused instanceof ChatOver || refused instanceof PersonChanged) && !stopped(own)) {
					sentVars = NO_HEADERS;
					key = options.randomUUID();
					answer = await attempt();
					refused = answer.ok ? null : await refusedAnswer(answer, audioLimit);
					if (refused === null && own === authority) {
						if (outgoing.vars === void 0 && vars === carried) vars = NO_VARS;
						notTaken("refused", [...names.values()]);
					}
				}
				if (refused !== null) throw refused;
				if (own === authority) notTaken("ignored", ignoredVars(answer, sentVars));
				if (conversation === held.conversation) {
					const accepted = await answer.json().catch(() => null);
					if (own !== authority || closed) return;
					if (accepted !== null) moveVisitor(accepted);
					if (visitorLineId !== void 0) {
						if (typeof accepted?.message_id !== "string") throw new ChatProblem("The message acknowledgement was invalid.");
						const id = accepted.message_id;
						visitorLines.set(id, visitorLineId);
						const final = earlyFinal.get(id);
						if (final !== void 0) finalizeVisitor(id, final);
					}
				}
			} catch (error) {
				if (own === authority && !gone) {
					unanswered = Math.max(0, unanswered - 1);
					if (error instanceof ChatOver) finished({ reason: "ended" });
					if (error instanceof PersonChanged) startApart(error);
				}
				throw error instanceof PersonChanged ? changed() : error;
			} finally {
				if (visitorLineId !== void 0 && --sendsAwaitingAck === 0) earlyFinal.clear();
			}
			if (closed || conversation !== held.conversation) return;
			sentVisitorToken = true;
			if (!live && owed()) await listen();
		},
		get identity() {
			return held.identity ?? null;
		},
		async startVoice(voiceOptions) {
			if (!available() || identifying || unsure) throw changed();
			const own = authority;
			const conversation = held.conversation;
			const controller = new AbortController();
			const abort = () => controller.abort();
			const signal = voiceOptions?.signal;
			if (signal?.aborted) abort();
			signal?.addEventListener("abort", abort, { once: true });
			calls.add(abort);
			try {
				const liveCall = await startVoice({
					baseUrl: base,
					fetcher: call,
					bearer: () => own.bearer,
					conversation: () => conversation
				}, {
					...voiceOptions,
					signal: controller.signal
				}, options.voicePlatform);
				const cancel = () => {
					liveCall.stop().catch(() => void 0);
				};
				if (!available() || authority !== own) {
					cancel();
					throw changed();
				}
				calls.add(cancel);
				liveCall.on("ended", () => calls.delete(cancel));
				return liveCall;
			} finally {
				calls.delete(abort);
				signal?.removeEventListener("abort", abort);
			}
		},
		get identifying() {
			return identifying !== void 0;
		},
		get owner() {
			return ownerNow();
		},
		get named() {
			return named;
		},
		get proven() {
			return proven;
		},
		get unsure() {
			return unsure;
		},
		get vars() {
			return vars;
		},
		setVars(next) {
			const taken = takeVars(next);
			if (identifying) throw new Error("A sign-in is being checked. Give that person's vars to identify.");
			vars = taken;
		},
		identify(proof, { vars: theirs } = {}) {
			const theirVars = theirs && takeVars(theirs);
			checkTab();
			if (gone) return Promise.reject(over !== null ? new ChatOver("This chat has ended.") : new ChatProblem("This chat was closed."));
			name(keyOf(proof));
			return check(() => signIn(proof, theirVars));
		},
		doubt() {
			if (!gone && held.session && judge("", "silent").chat === "hide") name("");
		},
		mayBeProved() {
			if (gone || !held.session) return;
			judge("", "code");
			if (named === "") name(owner.person);
		},
		startAgain() {
			return check(async () => {
				if (lost()) return false;
				const before = held.conversation;
				if (unsure) startApartFor(namedOnly(named));
				else if (held.session) return true;
				if (tried !== void 0) return signIn(tried);
				owner = namedOnly(named);
				return begin(before, owner);
			});
		},
		signOut({ ifNamed = false, vars: next = NO_VARS } = {}) {
			const nextVars = takeVars(next);
			const stays = () => ifNamed && whoseChat(ownerNow(), "", "nobody").chat === "keep";
			if (!identifying && stays()) return Promise.resolve();
			if (!gone) name("");
			return check(async () => {
				if (lost()) return false;
				if (stays()) return true;
				const before = held.conversation;
				arriving = nextVars;
				try {
					startApartFor(NOBODY);
				} finally {
					arriving = void 0;
				}
				return begin(before, NOBODY);
			});
		},
		end() {
			if (over !== null) return Promise.resolve(over);
			if (!available() || identifying || unsure) return Promise.reject(changed());
			const own = authority;
			ending ??= endOnServer(call, base, held).then((end) => own === authority ? finished(end) : end).finally(() => {
				if (own === authority) ending = null;
			});
			return ending;
		},
		async forget() {
			if (!available() || identifying || unsure) throw changed();
			const own = authority;
			if (!(await call(base + "/v1/sessions/" + held.session + "/forget", {
				method: "POST",
				headers: {
					Authorization: "Bearer " + held.session,
					"Content-Type": "application/json"
				},
				credentials: "omit",
				body: "{}"
			})).ok) throw new ChatProblem("The chat could not be forgotten.");
			if (own !== authority) return;
			own.messages.abort();
			stop();
		},
		reopen,
		close() {
			stop();
			emit("state", "closed");
		}
	};
}
async function start(call, base, options, renewing, proof, vars, ignored) {
	if (proof === void 0 && options.session !== void 0 && renewing === void 0) return await options.session();
	const resuming = renewing === void 0 && proof === void 0 ? options.resume : void 0;
	const body = renewing ? { conversation: renewing.conversation } : resuming !== void 0 ? { resume: resuming } : {};
	if (resuming !== void 0 && (options.visitorId ?? "") !== "") body["visitor_id"] = options.visitorId;
	if (proof !== void 0) {
		body["site_token"] = proof;
		if (options.entry !== void 0) body["entry"] = options.entry;
	}
	if (proof === void 0 && renewing === void 0 && options.visitorToken) body["visitor_token"] = options.visitorToken;
	if (proof === void 0 && renewing === void 0 && !resuming) {
		if (options.entry !== void 0) body["entry"] = options.entry;
		if (options.bindingLink !== void 0) body["binding_link"] = options.bindingLink;
		if ((options.visitorId ?? "") !== "") body["visitor_id"] = options.visitorId;
	}
	const answer = await call(base + "/v1/agents/" + options.agent + "/sessions", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...renewing === void 0 ? {} : { Authorization: "Bearer " + renewing.session },
			...vars?.headers
		},
		credentials: options.withCredentials === true ? "include" : "omit",
		body: JSON.stringify(body)
	});
	if (answer.status === 400 && body["resume"] && body["visitor_id"]) return await start(call, base, {
		...options,
		visitorId: ""
	}, renewing, proof, vars, ignored);
	if (!answer.ok) {
		const { gone, reason } = await refusal(answer);
		if (!gone && vars?.names.size && [400, 403].includes(answer.status)) throw new VarsRefused();
		if (proof !== void 0 && answer.status === 401 && !gone) throw reason === TOKEN_USED ? new ProofUnknown() : new ProofRefused();
		const unknown = answer.status === 401 || answer.status === 400;
		throw gone ?? (resuming !== void 0 && unknown ? new ChatOver("This chat has ended.") : new ChatProblem("No session."));
	}
	if (vars) ignored?.(ignoredVars(answer, vars));
	return await answer.json();
}
var NO_HEADERS = varHeaders(NO_VARS);
var VarsRefused = class extends Error {};
async function endOnServer(call, base, session) {
	const answer = await call(base + "/v1/sessions/" + session.session + "/end", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + session.session,
			"Content-Type": "application/json"
		},
		credentials: "omit",
		body: "{}"
	});
	if (answer.status === 401) return { reason: "ended" };
	if (!answer.ok) throw new ChatProblem("The chat could not be ended.");
	const ended = await answer.json();
	return { reason: typeof ended.reason === "string" ? ended.reason : "ended" };
}
var ProofRefused = class extends ChatProblem {
	constructor() {
		super("That sign-in was not accepted.");
	}
};
var ProofUnknown = class extends ChatProblem {
	constructor() {
		super("That sign-in could not be checked. Please sign in again.");
	}
};
var TOKEN_USED = "Use a fresh site sign-in token.";
var NO_SIGN_IN = "Site sign-in ";
var saysNothing = (status, reason) => reason === void 0 || reason === TOKEN_USED || status === 408 || status === 429 || status >= 500 && !reason.startsWith(NO_SIGN_IN);
async function prove(call, base, session, proof) {
	const answer = await call(base + "/v1/sessions/" + session.session + "/identity", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + session.session,
			"Content-Type": "application/json"
		},
		credentials: "omit",
		body: JSON.stringify({ site_token: proof })
	}).catch(() => {
		throw new ProofUnknown();
	});
	if (answer.ok) return await answer.json().catch(() => {
		throw new ProofUnknown();
	});
	const { gone, reason } = await refusal(answer);
	if (gone instanceof PersonChanged) return "other";
	if (gone) throw gone;
	if (saysNothing(answer.status, reason)) throw new ProofUnknown();
	throw new ChatProblem("That sign-in was not accepted.");
}
async function refusal(answer) {
	const told = await answer.json().catch(() => null);
	const reason = typeof told?.["reason"] === "string" ? told["reason"] : void 0;
	if (answer.status === 403) {
		const token = told?.["visitor_token"];
		if ([reason, told?.["reason_code"]].includes(PERSON_CHANGED)) return {
			reason,
			gone: new PersonChanged(typeof token === "string" ? token : void 0)
		};
	}
	return reason === CHAT_ENDED ? {
		reason,
		gone: new ChatOver("This chat has ended.")
	} : { reason };
}
async function refusedAnswer(answer, audioLimit) {
	const { reason, gone } = await refusal(answer);
	return gone ?? new ChatProblem(fileRefusal(reason, audioLimit) ?? "The message was not accepted.");
}
function audioLimitFor(entry) {
	const max = entry?.upload_max_bytes ?? 0xa00000;
	return Math.min(max, entry?.audio_max_bytes ?? max);
}
async function ticket(call, base, session, options) {
	const answer = await call(base + "/v1/stream-tickets", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + session.session,
			"Content-Type": "application/json"
		},
		credentials: options.withCredentials === true ? "include" : "omit",
		body: "{}"
	});
	if (!answer.ok) {
		const { gone } = await refusal(answer);
		throw gone ?? new ChatProblem("The replies could not be opened.");
	}
	return await answer.json();
}
async function upload(call, base, session, file, encodeBase64, check, entry) {
	const audio = isChatAudio(file.type);
	if (!accepts(file.type, entry)) throw new ChatProblem(audio ? AUDIO_REFUSALS.wrong_kind : "That kind of file cannot be sent.");
	const limit = audio ? audioLimitFor(entry) : entry?.upload_max_bytes ?? 0xa00000;
	if (file.size > limit) throw new ChatProblem(audio ? audioTooLarge(limit) : file.type.startsWith("image/") ? FILE_REFUSALS.image_too_large : "That file is too large.");
	await check();
	const asked = await call(base + "/v1/sessions/" + session.session + "/uploads", {
		method: "POST",
		headers: {
			Authorization: "Bearer " + session.session,
			"Content-Type": "application/json"
		},
		body: JSON.stringify({
			name: file.name,
			media_type: file.type,
			size_bytes: file.size
		})
	});
	if (!asked.ok) throw await refusedFile(asked, "The file was refused.", audio ? limit : void 0);
	const place = await asked.json();
	await check();
	const bytes = await file.arrayBuffer();
	await check();
	const put = await call(base + place.upload_url, {
		method: "PUT",
		headers: {
			Authorization: "Bearer " + session.session,
			"Content-Type": "application/json"
		},
		body: JSON.stringify({ content_base64: encodeBase64(new Uint8Array(bytes)) })
	});
	if (!put.ok) throw await refusedFile(put, "The file could not be sent.", audio ? limit : void 0);
	return place.upload_id;
}
var FILE_REFUSALS = {
	wrong_kind: "That kind of file cannot be sent here.",
	wrong_type: "That file is not the kind it says it is.",
	wrong_size: "The file changed while it was being sent. Try again.",
	too_large: "That file is too large.",
	image_too_large: "That picture is too large. Pictures can be up to 3.75 MB, so try a smaller one.",
	pdfs_not_taken: "PDFs can't be sent here yet. Send a picture, or paste the text into the chat.",
	unsafe_file: "That file did not pass its safety scan, so it was not sent.",
	scan_incomplete: "That file could not be scanned for safety, so it was not sent. Try a different file.",
	picture_location: "That picture has a location saved in it. Send a copy without the location.",
	picture_too_big: "That picture is too big: each side can be at most 8192 pixels.",
	unreadable_pdf: "That PDF can't be read here. Paste its text into the chat instead.",
	session_upload_limit: "This chat has reached its limit of files.",
	client_upload_limit: "You've sent a lot of files. Try again later.",
	upload_request_limit: "That was a lot of files at once. Try again in a minute.",
	upload_in_progress: "That file is still being sent.",
	upload_too_slow: "That file took too long to send. Try again.",
	uploads_busy: "Files are busy right now. Try again in a moment.",
	company_upload_limit: "Too many files are being sent right now. Try again later."
};
var AUDIO_REFUSALS = {
	wrong_kind: "That kind of file cannot be sent here: this chat doesn't take audio files.",
	wrong_type: "That recording couldn't be read. Try an MP3, M4A, WAV or another common audio file.",
	too_large: "That recording is too large. Try a shorter one.",
	unsafe_file: "That recording did not pass its safety scan, so it was not sent.",
	scan_incomplete: "That recording could not be scanned for safety, so it was not sent. Try again."
};
function audioTooLarge(limit) {
	const mb = Math.floor(limit / 1048576 * 10) / 10;
	return mb > 0 ? "That recording is too large. Recordings can be up to " + String(mb) + " MB, so try a shorter one." : AUDIO_REFUSALS.too_large;
}
function fileRefusal(reason, audioLimit) {
	if (reason === void 0) return void 0;
	if (audioLimit !== void 0) {
		if (reason === "too_large") return audioTooLarge(audioLimit);
		const said = AUDIO_REFUSALS[reason];
		if (said !== void 0) return said;
	}
	return FILE_REFUSALS[reason];
}
async function refusedFile(answer, otherwise, audioLimit) {
	const { reason, gone } = await refusal(answer);
	if (gone instanceof PersonChanged) return gone;
	return new ChatProblem(fileRefusal(reason, audioLimit) ?? otherwise);
}
async function sendWithScan(post, wait) {
	for (let tried = 1;; tried += 1) {
		const answer = await post();
		if (answer.status !== 503) return answer;
		const { reason } = await refusal(answer.clone());
		if (reason !== "scan_pending") return answer;
		if (tried >= SCAN_TRIES) throw new ChatProblem("Your file is still being scanned. Send it again in a moment.");
		await wait(SCAN_WAIT_MS);
	}
}
function parse(data) {
	try {
		return JSON.parse(data);
	} catch {
		return null;
	}
}
function said(problem) {
	return problem instanceof ChatProblem ? problem.message : "The connection was lost.";
}
export { namedOnly as _, connect as a, HeldTyping as c, rememberAudioMuted as d, SILENT as f, carries as g, frameWithinBounds as h, chatUploadAccept as i, VoiceProblem as l, fitWithin as m, ChatProblem as n, takeVars as o, floatLevel as p, PersonChanged as r, varHeaders as s, ChatOver as t, audioMutedRemembered as u, personKey as v, writeOwner as y };
