import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, AppState, FlatList, Image, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, useWindowDimensions } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { _ as namedOnly, c as HeldTyping, d as rememberAudioMuted, f as SILENT, g as carries, i as chatUploadAccept, l as VoiceProblem, n as ChatProblem, o as takeVars, r as PersonChanged, s as varHeaders, t as ChatOver, u as audioMutedRemembered, v as personKey, y as writeOwner } from "./shared-src.js";
import Svg, { Path } from "react-native-svg";
import { jsx, jsxs } from "react/jsx-runtime";
import { i as secureChatStore, n as connectNative, r as pickFiles, t as chatFetch } from "./shared-native.js";
import { File, Paths } from "expo-file-system";
import { useEvent } from "expo";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { VideoView, useVideoPlayer } from "expo-video";
function heldCaptions(held, caption) {
	const mine = held.find((one) => one.from === caption.from);
	if (caption.final) return mine && mine.id !== caption.id ? held : held.filter((one) => one.from !== caption.from);
	return [...held.filter((one) => one.from !== caption.from), caption];
}
function captionsAfterTurn(held, turn) {
	return held.filter((one) => one.from !== turn.from);
}
var UNITS = {
	zero: "0",
	one: "1",
	won: "1",
	two: "2",
	to: "2",
	too: "2",
	three: "3",
	four: "4",
	for: "4",
	five: "5",
	six: "6",
	seven: "7",
	eight: "8",
	ate: "8",
	nine: "9"
};
var ZERO_SOUNDS = new Set(["oh", "o"]);
var WEAK = new Set([
	"won",
	"to",
	"too",
	"for",
	"ate"
]);
var TEENS = {
	ten: "10",
	eleven: "11",
	twelve: "12",
	thirteen: "13",
	fourteen: "14",
	fifteen: "15",
	sixteen: "16",
	seventeen: "17",
	eighteen: "18",
	nineteen: "19"
};
var TENS = {
	twenty: "2",
	thirty: "3",
	forty: "4",
	fifty: "5",
	sixty: "6",
	seventy: "7",
	eighty: "8",
	ninety: "9"
};
var REPEATS = {
	double: 2,
	triple: 3
};
var FILLER = new Set([
	"um",
	"uh",
	"okay",
	"ok",
	"so",
	"it's",
	"its",
	"it",
	"is",
	"that's",
	"thats",
	"the",
	"code",
	"and"
]);
var tokensOf = (text) => text.toLowerCase().replace(/(\d)[,.\-–—\s]+(?=\d)/g, "$1").replace(/[-–—]/g, " ").replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean);
var digitLike = (token) => token !== void 0 && (/^\d+$/.test(token) || UNITS[token] !== void 0 || TEENS[token] !== void 0 || TENS[token] !== void 0 || REPEATS[token] !== void 0);
function codeDigits(text) {
	const tokens = tokensOf(text);
	const runs = [];
	let strong = "";
	let run = "";
	let solid = false;
	let other = false;
	const flush = () => {
		if (run) runs.push(run);
		if (solid) strong += run;
		run = "";
		solid = false;
	};
	const add = (digits, token) => {
		run += digits;
		if (!WEAK.has(token)) solid = true;
	};
	for (let at = 0; at < tokens.length; at++) {
		const token = tokens[at];
		const next = tokens[at + 1] ?? "";
		const repeat = REPEATS[token];
		if (ZERO_SOUNDS.has(token)) {
			if (run !== "" || digitLike(next)) add("0", token);
		} else if (/^\d+$/.test(token)) add(token, token);
		else if (repeat !== void 0 && UNITS[next] !== void 0) {
			add(UNITS[next].repeat(repeat), token);
			at++;
		} else if (UNITS[token] !== void 0) add(UNITS[token], token);
		else if (TEENS[token] !== void 0) add(TEENS[token], token);
		else if (TENS[token] !== void 0) {
			const unit = UNITS[next];
			add(TENS[token] + (unit !== void 0 && unit !== "0" ? unit : "0"), token);
			if (unit !== void 0 && unit !== "0") at++;
		} else if (FILLER.has(token)) continue;
		else {
			other = true;
			flush();
		}
	}
	flush();
	const digits = runs.join("");
	if (ZERO_SOUNDS.has(tokens[0] ?? "") && !other && digits.length === 7) return {
		digits: digits.slice(1),
		only: true,
		runs: [digits.slice(1)],
		strong: digits.slice(1)
	};
	return {
		digits,
		only: digits !== "" && !other,
		runs,
		strong
	};
}
var CODE_DIGITS = 6;
var holdsCode = (text) => {
	const { digits, only, strong } = codeDigits(text);
	return [
		only ? digits : "",
		strong,
		text.replace(/\D/g, "")
	].some((all) => all.length === CODE_DIGITS);
};
var mayHoldCode = (text) => text.includes("[code]") || holdsCode(text);
function withDelta(held, id, text) {
	const found = held.find((one) => one.id === id);
	if (found === void 0) return [...held, {
		id,
		from: "agent",
		text,
		done: false
	}];
	if (found.done) return held;
	return held.map((one) => one.id === id ? {
		...one,
		text: one.text + text
	} : one);
}
function withReplace(held, id, text) {
	const found = held.find((one) => one.id === id);
	if (found === void 0) return [...held, {
		id,
		from: "agent",
		text,
		done: false
	}];
	if (found.done || found.text === text) return held;
	return held.map((one) => one.id === id ? {
		...one,
		text
	} : one);
}
function withMessage(held, message) {
	if (!held.some((one) => one.id === message.id)) return [...held, message];
	return held.map((one) => one.id === message.id ? message : one);
}
function withVisitor(held, id, text, files) {
	if (held.some((one) => one.id === id)) return held;
	return [...held, {
		id,
		from: "visitor",
		text,
		done: false,
		...files.length === 0 ? {} : { files: files.map((file) => file.name) }
	}];
}
function confirmVisitor(held, id, text) {
	return held.flatMap((one) => one.id !== id || one.from !== "visitor" ? [one] : text === null ? [] : [{
		...one,
		done: true,
		text: text ?? one.text
	}]);
}
var maySayCode = (messages) => messages.some((one) => one.from === "visitor" && mayHoldCode(one.text));
var EN = {
	newChat: "Start a new chat",
	newChatQuestion: "Start a new chat?",
	newChatMeans: "This ends the current chat and clears it from this window.",
	newChatConfirm: "Start new chat",
	endChat: "End chat",
	endChatQuestion: "End this chat?",
	endChatMeans: "This closes the conversation. You can't pick it up again.",
	endChatCall: "Your call will end too.",
	keepChatting: "Keep chatting",
	chatEnded: "This chat has ended.",
	endFailed: "The chat could not be ended. Try again.",
	backToCall: "Back to your call",
	loadingChat: "Loading your chat",
	startFailed: "We couldn't connect your new chat.",
	startAgain: "Try again",
	signedOut: "Someone else signed in, so this chat was closed.",
	signedOutReload: "Someone else signed in, so this chat was closed. Reload the page to start a new one.",
	signInFailed: "We couldn't check your sign-in. Please try again.",
	signInRefused: "Your sign-in wasn't accepted. Sign in again, or start a new chat without it.",
	signInUnknown: "We couldn't check your sign-in. Sign in again, or start a new chat without it.",
	notSent: "We couldn't check your sign-in, so your message wasn't sent. You can send it again.",
	heldUnsent: "Your message hasn't been sent.",
	openLauncher: "Chat with us",
	closeWindow: "Minimize the chat",
	window: "Chat",
	transcript: "Conversation",
	placeholder: "Write a message",
	send: "Send",
	attach: "Attach a file",
	attachedFiles: (count) => count === 1 ? "1 file attached" : count + " files attached",
	removeFile: (name) => "Remove " + name,
	audioFile: "Audio file",
	startVoice: "Talk instead",
	stopVoice: "End call",
	endVoice: "End",
	voiceBack: "Back to chat",
	muteVoice: "Mute the microphone",
	muteAudio: "Mute the agent's voice",
	voiceAudioMuted: "The agent's voice is muted. Replies appear here as text.",
	voicePanel: "Talking",
	chooseVoice: "Which voice would you like to hear?",
	feminineVoice: "Feminine voice",
	masculineVoice: "Masculine voice",
	changeVoice: "Change voice",
	voiceConnecting: "Connecting",
	voiceListening: "Listening",
	voiceThinking: "Thinking",
	voiceSpeaking: "Speaking",
	voiceMuted: "Your microphone is muted",
	voiceMicDenied: "Your browser did not let this page use the microphone. Allow it in the browser's site settings, or type instead.",
	voiceNoMic: "No microphone was found. Connect one, or type instead.",
	voiceNotSupported: "Talking does not work in this browser. You can type instead.",
	voiceUnavailable: "Talking is not available right now.",
	voiceDropped: "The call dropped. You can start again, or type instead.",
	voiceTimeUp: "The call reached its time limit. You can start again, or type instead.",
	voiceQuiet: "The call ended after a quiet spell.",
	voiceStopped: "Talking stopped.",
	poweredBy: "Powered by Falcon",
	fromAgent: "Them",
	fromVisitor: "You",
	writing: "Writing a reply",
	failed: "The connection dropped.",
	answerCutOff: "That answer was cut off.",
	suggested: "Suggested questions"
};
var WRITTEN = { en: EN };
function wordsFor(locale) {
	if (locale === void 0) return EN;
	const language = locale.toLowerCase().split("-")[0] ?? "";
	return WRITTEN[locale.toLowerCase()] ?? WRITTEN[language] ?? EN;
}
var RISE_HALF_MS = 35;
var FALL_HALF_MS = 170;
var CALM_STEPS = 4;
var MOST_ON_THE_LINE = 110;
function callStage(phase, state, muted) {
	if (phase === "choosing") return "choosing";
	if (phase === "starting") return "connecting";
	if (state === "listening") return muted ? "muted" : "listening";
	if (state === "thinking" || state === "speaking") return state;
	return "connecting";
}
function statusOf(stage, words) {
	if (stage === "choosing") return words.chooseVoice;
	if (stage === "listening") return words.voiceListening;
	if (stage === "thinking") return words.voiceThinking;
	if (stage === "speaking") return words.voiceSpeaking;
	return stage === "muted" ? words.voiceMuted : words.voiceConnecting;
}
function eased(from, to, ms) {
	const half = to > from ? RISE_HALF_MS : FALL_HALF_MS;
	return to + (from - to) * 2 ** (-ms / half);
}
function drivenBy(stage, levels) {
	if (stage === "listening") return levels.person;
	if (stage === "speaking") return levels.agent;
	return 0;
}
function calmStep(level) {
	return Math.round(Math.min(1, Math.max(0, level)) * CALM_STEPS);
}
function lastWords(text, most = MOST_ON_THE_LINE) {
	const whole = text.trim();
	if (whole.length <= most) return whole;
	const tail = whole.slice(-most - 1);
	const space = tail.indexOf(" ");
	return "…" + (space < 0 ? tail.slice(1) : tail.slice(space + 1));
}
function captionLine(captions, said) {
	const newest = captions[captions.length - 1];
	if (newest !== void 0) return {
		from: newest.from,
		text: newest.text,
		live: true
	};
	if (said === null || said.text.trim() === "") return null;
	return {
		from: said.from,
		text: said.text,
		live: false
	};
}
function ringLook(stage, ring, swing) {
	const still = stage === "connecting" || stage === "choosing" || stage === "muted";
	const opacity = stage === "speaking" ? .28 - ring * .05 + swing * .16 : .62 - ring * .12 + swing * .38;
	return {
		opacity: still ? "" : String(opacity),
		transform: stage === "muted" && ring === 1 ? "" : `scale(${1 + ring * .15 + swing * ring * .13})`,
		boxShadow: `0 0 ${swing * 40}px var(--sys-color-secondary)`
	};
}
Object.freeze(["Working on it…"]);
Object.freeze([
	"·",
	"··",
	"···"
]);
function stableHash(text) {
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	return hash >>> 0;
}
var WAITING_ROTATE_MS = 3e3;
function waitingStart(lines, turnId) {
	return lines.length === 0 ? -1 : stableHash(turnId) % lines.length;
}
function rotateWaiting(lines, turnId, show) {
	const start = waitingStart(lines, turnId);
	if (start < 0) return () => void 0;
	show(start);
	if (lines.length < 2) return () => void 0;
	let at = start;
	const timer = setInterval(() => {
		at = (at + 1) % lines.length;
		show(at);
	}, WAITING_ROTATE_MS);
	return () => clearInterval(timer);
}
var MEDIA_REF = /!?\[[^\]\n]{0,300}\]\(\s*(?:mediajob_[a-f0-9]{32}|pic_[1-9][0-9]{0,5})\s*\)/g;
var BARE_JOB = /\bmediajob_[a-f0-9]{32}\b/g;
var PARTIAL_TAIL = /!?\[[^\]\n]{0,300}(?:\](?:\((?:m(?:e(?:d(?:i(?:a(?:j(?:o(?:b(?:_[a-f0-9]{0,32})?)?)?)?)?)?)?)?|p(?:i(?:c(?:_[0-9]{0,6})?)?)?)?)?)?$/;
function visibleText(text) {
	if (!text) return text;
	return text.replace(MEDIA_REF, "").replace(BARE_JOB, "").replace(PARTIAL_TAIL, (tail) => /^!?\[/.test(tail) && tail.includes("](") ? "" : tail).replace(/[ \t]{2,}/g, " ").replace(/ +([.,!?;:])/g, "$1").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function uploadEntryFor(entry, webChat) {
	const base = entry.upload ?? { accept_images: entry.acceptImages };
	if (webChat === null) return base;
	return {
		...base,
		accept_images: webChat.attachments.includes("images"),
		accept_audio: webChat.attachments.includes("audio") && base.accept_audio === true
	};
}
function pickerAccept(entry) {
	return chatUploadAccept(entry);
}
var AUDIO_TYPES = new Set(chatUploadAccept({
	accept_images: false,
	accept_audio: true
}).split(","));
function isAudioFile(type) {
	return AUDIO_TYPES.has(type);
}
var EMPTY = {
	text: "",
	files: []
};
var together = (one, then) => ({
	text: [one.text, then.text].filter(Boolean).join("\n"),
	files: [...one.files, ...then.files]
});
var Drafts = class {
	#by = new Map();
	#boxes = new Set();
	writer = "";
	watch = (box) => {
		this.#boxes.add(box);
		return () => void this.#boxes.delete(box);
	};
	now = () => this.#by.get(this.writer) ?? EMPTY;
	write(draft) {
		this.#by.set(this.writer, draft);
		this.#tell();
	}
	giveBack(words, by = this.writer) {
		this.#by.set(by, together(words, this.#by.get(by) ?? EMPTY));
		this.#tell();
	}
	turnTo(person, still = false) {
		const was = this.writer;
		if (was === person) return true;
		this.writer = person;
		const { text, files } = this.now();
		const passes = carries(was, person) || still && !text && !files.length;
		if (passes) this.#pass(was, (theirs, since) => together(since, theirs));
		this.#tell();
		return passes;
	}
	accepted() {
		for (const from of [...this.#by.keys()]) if (from !== this.writer && carries(from, this.writer, true)) this.#pass(from, together);
		this.keepOnly();
	}
	keepOnly(refused = false) {
		for (const from of [...this.#by.keys()]) if (from !== this.writer || refused && from === "") this.#by.delete(from);
		this.#tell();
	}
	clear() {
		this.#by.clear();
		this.#tell();
	}
	#pass(from, join) {
		const words = this.#by.get(from);
		if (words === void 0) return;
		this.#by.delete(from);
		this.#by.set(this.writer, join(words, this.now()));
	}
	#tell() {
		for (const box of [...this.#boxes]) box();
	}
};
function useDraft(drafts, hidden) {
	const draft = useSyncExternalStore(drafts.watch, drafts.now, drafts.now);
	return [hidden ? EMPTY : draft, useCallback((next) => drafts.write({
		...drafts.now(),
		...next
	}), [drafts])];
}
var useDrafts = () => useState(() => new Drafts())[0];
var remembered = (agent) => "falcon-chat-voice:" + agent;
function useVoice(options) {
	const { agent, chat, words, choices, defaultVoice, host } = options;
	const [phase, setPhase] = useState("idle");
	const [state, setState] = useState(null);
	const [muted, setMuted] = useState(false);
	const [audioMuted, setAudioMuted] = useState(() => audioMutedRemembered(host.storage, agent));
	const audioOff = useRef(audioMuted);
	const [captions, setCaptions] = useState([]);
	const noticeRef = useRef(null);
	const [recordingNotice, setRecordingNotice] = useState();
	const [problem, setProblem] = useState(null);
	const call = useRef(null);
	const turned = useRef(options.onTurn);
	turned.current = options.onTurn;
	const returned = useRef(options.onReturned);
	returned.current = options.onReturned;
	const held = useRef(new HeldTyping());
	const dropped = useRef(new WeakSet());
	const starting = useRef(null);
	const connecting = useRef(false);
	const settings = useRef(options.start);
	settings.current = options.start;
	const beforeStart = useRef(options.beforeStart);
	beforeStart.current = options.beforeStart;
	const said = useCallback((reason) => reason === "ended_by_person" ? null : reason === "length_limit" ? words.voiceTimeUp : reason === "idle" ? words.voiceQuiet : reason === "disconnected" ? words.voiceDropped : words.voiceStopped, [words]);
	const stopStarting = useCallback(() => {
		if (starting.current === null) return;
		starting.current.abort();
		starting.current = null;
		connecting.current = false;
		setPhase("idle");
		setState(null);
		setCaptions([]);
		held.current.giveBack((text) => returned.current(text));
	}, []);
	const begin = useCallback((chosen) => {
		if (chat === null) return;
		const attempt = new AbortController();
		starting.current = attempt;
		setRecordingNotice(void 0);
		setPhase("starting");
		setState("connecting");
		setProblem(null);
		setCaptions([]);
		const open = () => chat.startVoice({
			...settings.current ?? {},
			onRecordingLoss: () => {
				if (!attempt.signal.aborted) setRecordingNotice("Part of this call could not be recorded.");
			},
			showRecordingNotice: (notice) => {
				setRecordingNotice(notice);
				return host.noticeShown(noticeRef, notice);
			},
			audioMuted: audioOff.current,
			signal: attempt.signal,
			onMicrophone: () => {
				connecting.current = true;
			},
			...chosen === void 0 ? {} : { voice: chosen }
		});
		const waiting = beforeStart.current?.();
		(waiting === void 0 ? open() : waiting.then(() => {
			if (attempt.signal.aborted) throw new VoiceProblem("not_available");
			return open();
		})).then((started) => {
			if (attempt.signal.aborted) {
				started.stop();
				return;
			}
			starting.current = null;
			connecting.current = false;
			call.current = started;
			if (started.audioMuted !== audioOff.current) started.muteAudio(audioOff.current);
			setMuted(false);
			setState(started.state);
			setPhase("live");
			const gone = () => dropped.current.has(started);
			started.on("state", (next) => {
				if (!gone()) setState(next);
			});
			started.on("caption", (caption) => {
				if (!gone()) setCaptions((held) => heldCaptions(held, caption));
			});
			started.on("turn", (turn) => {
				if (gone()) return;
				setCaptions((held) => captionsAfterTurn(held, turn));
				turned.current(turn);
			});
			started.on("returned", (text) => {
				if (!gone()) returned.current(text);
			});
			held.current.deliver((text) => started.type(text), (text) => returned.current(text));
			started.on("ended", ({ reason }) => {
				if (gone()) return;
				call.current = null;
				setPhase("idle");
				setState(null);
				setCaptions([]);
				setProblem(said(reason));
			});
		}).catch((thrown) => {
			if (attempt.signal.aborted) return;
			starting.current = null;
			connecting.current = false;
			setPhase("idle");
			setState(null);
			setCaptions([]);
			held.current.giveBack((text) => returned.current(text));
			const kind = thrown instanceof VoiceProblem ? thrown.kind : "not_available";
			setProblem(kind === "microphone_denied" ? words.voiceMicDenied : kind === "no_microphone" ? words.voiceNoMic : kind === "not_supported" ? words.voiceNotSupported : kind === "connection" ? words.voiceDropped : words.voiceUnavailable);
		});
	}, [
		chat,
		said,
		words,
		host
	]);
	useEffect(() => () => {
		starting.current?.abort();
		call.current?.stop();
	}, []);
	const kept = () => {
		try {
			const value = host.storage.getItem(remembered(agent));
			return value === "feminine" || value === "masculine" ? value : void 0;
		} catch {
			return;
		}
	};
	return {
		...call.current?.remoteMedia && { remoteMedia: call.current.remoteMedia },
		...call.current?.video && { video: call.current.video },
		phase,
		state,
		muted,
		audioMuted,
		captions,
		problem,
		recordingNotice,
		noticeRef,
		choices,
		typedInput: call.current?.typedInput,
		levels: () => call.current?.levels() ?? SILENT,
		press() {
			const mine = kept();
			if (choices.length > 1 && (mine === void 0 || !choices.includes(mine))) {
				setProblem(null);
				setPhase("choosing");
				return;
			}
			begin(mine ?? (choices.length === 1 ? choices[0] : defaultVoice));
		},
		choose(chosen) {
			try {
				host.storage.setItem(remembered(agent), chosen);
			} catch {}
			begin(chosen);
		},
		changeVoice() {
			call.current?.stop();
			setPhase("choosing");
		},
		mute(next) {
			call.current?.mute(next);
			setMuted(next);
		},
		muteAudio(next) {
			audioOff.current = next;
			rememberAudioMuted(host.storage, agent, next);
			call.current?.muteAudio(next);
			setAudioMuted(next);
		},
		stop() {
			if (phase === "choosing") setPhase("idle");
			stopStarting();
			call.current?.stop();
		},
		drop() {
			held.current = new HeldTyping();
			starting.current?.abort();
			starting.current = null;
			connecting.current = false;
			const live = call.current;
			call.current = null;
			if (live !== null) {
				dropped.current.add(live);
				try {
					live.mute(true);
					live.muteAudio(true);
				} catch {}
				live.stop().catch(() => void 0);
			}
			setPhase("idle");
			setState(null);
			setMuted(false);
			setCaptions([]);
			setProblem(null);
			setRecordingNotice(void 0);
		},
		type(text) {
			if (connecting.current) {
				held.current.hold(text);
				setCaptions((shown) => [...shown.filter((one) => one.from !== "person"), {
					from: "person",
					id: "held",
					text,
					final: false
				}]);
				return true;
			}
			const live = call.current;
			if (live === null || live.state === "ended" || live.state === "connecting") return false;
			return live.type(text);
		}
	};
}
var parsed = (hex) => {
	const value = /^#([0-9a-f]{6})$/i.exec(hex)?.[1];
	if (value === void 0) return null;
	const at = (start) => parseInt(value.slice(start, start + 2), 16);
	return [
		at(0),
		at(2),
		at(4)
	];
};
var luminance = ([red, green, blue]) => {
	const channel = (value) => {
		const c = value / 255;
		return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
	};
	return .2126 * channel(red) + .7152 * channel(green) + .0722 * channel(blue);
};
function contrast(one, other) {
	const a = parsed(one);
	const b = parsed(other);
	if (a === null || b === null) return 1;
	const first = luminance(a) + .05;
	const second = luminance(b) + .05;
	return Math.max(first, second) / Math.min(first, second);
}
function readableOn(hex) {
	return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}
function readableOnBoth(one, other) {
	return Math.min(contrast(one, "#ffffff"), contrast(other, "#ffffff")) >= Math.min(contrast(one, "#000000"), contrast(other, "#000000")) ? "#ffffff" : "#000000";
}
function laid(over, under, amount) {
	const top = parsed(over);
	const bottom = parsed(under);
	if (top === null || bottom === null) return over;
	const channel = (at) => Math.round(top[at] * amount + bottom[at] * (1 - amount)).toString(16).padStart(2, "0");
	return "#" + channel(0) + channel(1) + channel(2);
}
function quietest(text, window, amount, floor) {
	for (let at = amount; at < 1; at += .05) {
		const tone = laid(text, window, at);
		if (contrast(tone, window) >= floor) return tone;
	}
	return text;
}
function windowTones(window, text) {
	return {
		"--sys-color-on-surface-variant": quietest(text, window, .6, 4.5),
		"--sys-color-outline": quietest(text, window, .4, 3),
		"--sys-color-outline-variant": laid(text, window, .14)
	};
}
function actionTones(accent, window, text) {
	const fill = contrast(accent, window) >= 2 ? accent : text;
	return {
		"--sys-color-secondary": fill,
		"--sys-color-on-secondary": readableOn(fill)
	};
}
var TOKENS_USED = [
	"--sys-color-primary",
	"--sys-color-on-primary",
	"--sys-color-secondary",
	"--sys-color-on-secondary",
	"--sys-color-tertiary",
	"--sys-color-primary-container",
	"--sys-color-on-primary-container",
	"--sys-color-surface",
	"--sys-color-surface-container",
	"--sys-color-surface-container-high",
	"--sys-color-on-surface",
	"--sys-color-on-surface-variant",
	"--sys-color-outline",
	"--sys-color-outline-variant",
	"--sys-color-secondary-container",
	"--sys-color-on-secondary-container",
	"--sys-elevation-level2",
	"--sys-elevation-level3",
	"--sys-motion-duration-quick",
	"--sys-motion-duration-prompt",
	"--sys-motion-duration-gentle",
	"--sys-motion-easing-entering",
	"--sys-motion-easing-leaving",
	"--sys-motion-easing-standard",
	"--sys-motion-easing-breathing",
	"--sys-shape-corner-extra-small",
	"--sys-shape-corner-small",
	"--sys-shape-corner-medium",
	"--sys-shape-corner-large",
	"--sys-shape-corner-full",
	"--sys-size-touch-target",
	"--sys-space-none",
	"--sys-space-tight",
	"--sys-space-small",
	"--sys-space-medium",
	"--sys-space-large",
	"--sys-space-extra-large",
	"--sys-space-section",
	"--sys-state-disabled-opacity",
	"--sys-state-hover-opacity",
	"--sys-state-pressed-opacity",
	"--sys-stroke-border",
	"--sys-stroke-emphasis",
	"--sys-type-body-large",
	"--sys-type-body-medium",
	"--sys-type-body-small",
	"--sys-type-label-medium",
	"--sys-type-label-large",
	"--sys-type-title-small",
	"--sys-type-title-medium"
];
var CHAT_FONT_FAMILY = "Chat Inter";
var INTER_FAMILY = `"${CHAT_FONT_FAMILY}","${CHAT_FONT_FAMILY} Fallback","Helvetica Neue",Arial,sans-serif`;
var DEFAULT_WEB_CHAT_FONT = "inter";
var RETIRED_DEFAULT = "instrument_sans";
function webChatFont(value) {
	return value === RETIRED_DEFAULT ? DEFAULT_WEB_CHAT_FONT : value;
}
function trimToUsed(tokens) {
	const kept = {};
	for (const name of TOKENS_USED) {
		const value = tokens?.[name];
		if (value !== void 0) kept[name] = value;
	}
	return kept;
}
var ROLES = {
	accent: ["--sys-color-primary"],
	window: ["--sys-color-surface"],
	text: [
		"--sys-color-on-surface",
		"--sys-color-on-surface-variant",
		"--sys-color-on-primary-container",
		"--sys-color-on-secondary-container"
	],
	message: ["--sys-color-surface-container", "--sys-color-secondary-container"],
	visitor_message: ["--sys-color-primary-container"]
};
var CORNERS = {
	square: {
		tail: "0px",
		bubble: "0px",
		window: "0px",
		control: "0px",
		full: "0px"
	},
	rounded: {
		tail: "4px",
		bubble: "16px",
		window: "16px",
		control: "8px",
		full: "999px"
	},
	pill: {
		tail: "6px",
		bubble: "18px",
		window: "16px",
		control: "999px",
		full: "999px"
	}
};
var ELEVATION = {
	light: {
		"--sys-elevation-level2": "0 2px 6px rgba(0,0,0,.12),0 6px 16px rgba(0,0,0,.14)",
		"--sys-elevation-level3": "0 2px 6px rgba(0,0,0,.06),0 16px 40px rgba(0,0,0,.18)"
	},
	dark: {
		"--sys-elevation-level2": "0 2px 6px rgba(0,0,0,.4),0 6px 16px rgba(0,0,0,.5)",
		"--sys-elevation-level3": "0 2px 6px rgba(0,0,0,.4),0 20px 56px rgba(0,0,0,.7)"
	}
};
var SYSTEM_FAMILY = "ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif";
var COMPOSITE = /^(\s*[^\s]+\s+[^\s]+\s+)(.+)$/;
var STOCK_FAMILY = /^["']?Instrument Sans\b/;
function withSystemFamily(tokens, family = SYSTEM_FAMILY, replaces = /^/) {
	for (const [name, value] of Object.entries(tokens)) {
		if (!name.startsWith("--sys-type-") || name.endsWith("-letter-spacing")) continue;
		const parts = COMPOSITE.exec(value);
		if (parts !== null && replaces.test(parts[2])) tokens[name] = parts[1] + family;
	}
	return tokens;
}
function skinTokens(skin, appearance, base) {
	const colours = skin[appearance];
	const tokens = { ...base };
	for (const [colour, roles] of Object.entries(ROLES)) for (const role of roles) tokens[role] = colours[colour];
	const ink = readableOn(colours.accent);
	tokens["--sys-color-on-primary"] = ink;
	tokens["--sys-color-tertiary"] = ink;
	Object.assign(tokens, windowTones(colours.window, colours.text), actionTones(colours.accent, colours.window, colours.text), ELEVATION[appearance]);
	const corners = CORNERS[skin.corners];
	tokens["--sys-shape-corner-extra-small"] = corners.tail;
	tokens["--sys-shape-corner-small"] = corners.control;
	tokens["--sys-shape-corner-medium"] = corners.bubble;
	tokens["--sys-shape-corner-large"] = corners.window;
	tokens["--sys-shape-corner-full"] = corners.full;
	if (skin.font === "brand" && skin.brand_font?.family) return withSystemFamily(tokens, JSON.stringify(skin.brand_font.family) + ", ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif");
	const font = webChatFont(skin.font);
	if (font === "inter") return withSystemFamily(tokens, INTER_FAMILY, STOCK_FAMILY);
	return font === "system" ? withSystemFamily(tokens) : tokens;
}
function appearanceFor(mode, deviceIsDark) {
	if (mode === "light" || mode === "dark") return mode;
	return deviceIsDark === true ? "dark" : "light";
}
var ALL = {
	falcon: { "css": {
		"--sys-color-primary": "#111111",
		"--sys-color-on-primary": "#ffffff",
		"--sys-color-secondary": "#6b6b6b",
		"--sys-color-on-secondary": "#ffffff",
		"--sys-color-tertiary": "#a23d42",
		"--sys-color-primary-container": "#f2f2f2",
		"--sys-color-on-primary-container": "#111111",
		"--sys-color-surface": "#ffffff",
		"--sys-color-surface-container": "#fafafa",
		"--sys-color-surface-container-high": "#f4f4f4",
		"--sys-color-on-surface": "#111111",
		"--sys-color-on-surface-variant": "#6b6b6b",
		"--sys-color-outline": "#808080",
		"--sys-color-outline-variant": "#ebebeb",
		"--sys-color-secondary-container": "#f4f4f4",
		"--sys-color-on-secondary-container": "#3d3d3d",
		"--sys-elevation-level2": "0px 4px 12px 0px rgba(0, 0, 0, 0.16)",
		"--sys-elevation-level3": "0px 6px 18px 0px rgba(0, 0, 0, 0.18)",
		"--sys-motion-duration-quick": "120ms",
		"--sys-motion-duration-prompt": "200ms",
		"--sys-motion-duration-gentle": "500ms",
		"--sys-motion-easing-entering": "cubic-bezier(0, 0, 0, 1)",
		"--sys-motion-easing-leaving": "cubic-bezier(0.3, 0, 1, 1)",
		"--sys-motion-easing-standard": "cubic-bezier(0.2, 0, 0, 1)",
		"--sys-motion-easing-breathing": "cubic-bezier(0.4, 0, 0.6, 1)",
		"--sys-shape-corner-extra-small": "4px",
		"--sys-shape-corner-small": "8px",
		"--sys-shape-corner-medium": "12px",
		"--sys-shape-corner-large": "16px",
		"--sys-shape-corner-full": "999px",
		"--sys-size-touch-target": "48px",
		"--sys-space-none": "0px",
		"--sys-space-tight": "4px",
		"--sys-space-small": "8px",
		"--sys-space-medium": "12px",
		"--sys-space-large": "16px",
		"--sys-space-extra-large": "24px",
		"--sys-space-section": "32px",
		"--sys-state-disabled-opacity": "0.38",
		"--sys-state-hover-opacity": "0.08",
		"--sys-state-pressed-opacity": "0.12",
		"--sys-stroke-border": "1px",
		"--sys-stroke-emphasis": "2px",
		"--sys-type-body-large": "400 16px/1.5 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-body-medium": "400 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-body-small": "400 12px/1.3333333333333333 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-label-medium": "600 12px/1.3333333333333333 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-label-large": "600 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-title-small": "600 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-title-medium": "600 16px/1.5 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif"
	} },
	"falcon-dark": { "css": {
		"--sys-color-primary": "#f2f2f2",
		"--sys-color-on-primary": "#111111",
		"--sys-color-secondary": "#9a9aa0",
		"--sys-color-on-secondary": "#0f0f10",
		"--sys-color-tertiary": "#d9656b",
		"--sys-color-primary-container": "#232326",
		"--sys-color-on-primary-container": "#f2f2f2",
		"--sys-color-surface": "#0f0f10",
		"--sys-color-surface-container": "#141415",
		"--sys-color-surface-container-high": "#1c1c1f",
		"--sys-color-on-surface": "#f2f2f2",
		"--sys-color-on-surface-variant": "#9a9aa0",
		"--sys-color-outline": "#737379",
		"--sys-color-outline-variant": "#26262a",
		"--sys-color-secondary-container": "#1e1e21",
		"--sys-color-on-secondary-container": "#d4d4d8",
		"--sys-elevation-level2": "0px 4px 12px 0px rgba(0, 0, 0, 0.16)",
		"--sys-elevation-level3": "0px 6px 18px 0px rgba(0, 0, 0, 0.18)",
		"--sys-motion-duration-quick": "120ms",
		"--sys-motion-duration-prompt": "200ms",
		"--sys-motion-duration-gentle": "500ms",
		"--sys-motion-easing-entering": "cubic-bezier(0, 0, 0, 1)",
		"--sys-motion-easing-leaving": "cubic-bezier(0.3, 0, 1, 1)",
		"--sys-motion-easing-standard": "cubic-bezier(0.2, 0, 0, 1)",
		"--sys-motion-easing-breathing": "cubic-bezier(0.4, 0, 0.6, 1)",
		"--sys-shape-corner-extra-small": "4px",
		"--sys-shape-corner-small": "8px",
		"--sys-shape-corner-medium": "12px",
		"--sys-shape-corner-large": "16px",
		"--sys-shape-corner-full": "999px",
		"--sys-size-touch-target": "48px",
		"--sys-space-none": "0px",
		"--sys-space-tight": "4px",
		"--sys-space-small": "8px",
		"--sys-space-medium": "12px",
		"--sys-space-large": "16px",
		"--sys-space-extra-large": "24px",
		"--sys-space-section": "32px",
		"--sys-state-disabled-opacity": "0.38",
		"--sys-state-hover-opacity": "0.08",
		"--sys-state-pressed-opacity": "0.12",
		"--sys-stroke-border": "1px",
		"--sys-stroke-emphasis": "2px",
		"--sys-type-body-large": "400 16px/1.5 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-body-medium": "400 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-body-small": "400 12px/1.3333333333333333 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-label-medium": "600 12px/1.3333333333333333 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-label-large": "600 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-title-small": "600 14px/1.4285714285714286 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif",
		"--sys-type-title-medium": "600 16px/1.5 \"Instrument Sans\", \"Helvetica Neue\", Arial, sans-serif"
	} }
};
var FALCON = {
	light: trimToUsed(ALL["falcon"]?.css),
	dark: trimToUsed(ALL["falcon-dark"]?.css)
};
function startingPoints(startFrom, companyTheme) {
	if (startFrom === "falcon" || companyTheme === null) return FALCON;
	return companyTheme;
}
function backgroundAppearance(background) {
	return readableOn(background) === "#ffffff" ? "dark" : "light";
}
function readableText(preferred, surface) {
	return contrast(preferred, surface) >= 4.5 ? preferred : readableOn(surface);
}
function messageFill(tint, background, text, amounts) {
	const away = readableOn(text);
	return [...amounts.map((amount) => laid(tint, background, amount)), ...amounts.map((amount) => laid(away, background, amount))].find((fill) => fill !== background && contrast(text, fill) >= 4.5) ?? background;
}
function coloursOn(palette, background) {
	const text = readableText(palette.text, background);
	return {
		...palette,
		window: background,
		text,
		message: messageFill(text, background, text, [.08, .05]),
		visitor_message: messageFill(palette.accent, background, text, [
			.2,
			.12,
			.06
		])
	};
}
function webChatFrom(found) {
	return {
		chatKey: found.chat_key,
		greeting: found.greeting,
		title: found.title,
		subtitle: found.subtitle,
		placeholder: found.placeholder,
		suggestedQuestions: found.suggested_questions,
		replyStyle: found.reply_style,
		continueDays: found.continue_days,
		appearance: found.appearance,
		bubble: {
			corner: found.bubble.corner,
			x: found.bubble.x,
			y: found.bubble.y,
			icon: found.bubble.icon,
			openAfterSeconds: found.bubble.open_after_seconds
		},
		mainColor: found.main_color,
		iconColor: found.icon_color,
		mainGradient: found.main_gradient ?? null,
		colorMode: found.color_mode ?? null,
		backgroundColor: found.background_color ?? null,
		skin: found.skin ?? null,
		threads: found.threads ?? "one",
		maxThreads: found.max_threads ?? null,
		allowDownloads: found.allow_downloads ?? true,
		allowPageRecorders: found.allow_page_recorders ?? false,
		attachments: found.attachments,
		waitingMessages: found.waiting_messages ?? []
	};
}
function windowLook(skin, window, deviceIsDark) {
	const background = window?.backgroundColor ?? null;
	if (background === null) return {
		skin,
		appearance: appearanceFor(window?.colorMode ?? skin.mode, deviceIsDark)
	};
	const appearance = backgroundAppearance(background);
	return {
		skin: {
			...skin,
			[appearance]: coloursOn(skin[appearance], background)
		},
		appearance
	};
}
function webChatTokens(window, colours) {
	const tokens = {};
	if (window.mainColor !== null) {
		const gradient = window.mainGradient;
		const on = gradient === null ? readableOn(window.mainColor) : readableOnBoth(window.mainColor, gradient.to);
		if (gradient !== null) tokens["--falcon-chat-main-fill"] = "linear-gradient(" + String(gradient.angle) + "deg, " + window.mainColor + ", " + gradient.to + ")";
		tokens["--sys-color-primary"] = window.mainColor;
		tokens["--sys-color-on-primary"] = on;
		tokens["--sys-color-tertiary"] = on;
		tokens["--sys-color-primary-container"] = window.mainColor;
		tokens["--sys-color-on-primary-container"] = on;
		Object.assign(tokens, actionTones(window.mainColor, colours.window, colours.text));
	}
	if (window.iconColor !== null) {
		tokens["--sys-color-tertiary"] = window.iconColor;
		if (window.mainColor !== null) {
			tokens["--sys-color-on-primary"] = window.iconColor;
			tokens["--sys-color-on-primary-container"] = window.iconColor;
		}
	}
	return tokens;
}
function headerStyleFor(own, mainColorShown) {
	return own?.header_style ?? (mainColorShown ? "solid" : "plain");
}
var SHADOWS = {
	none: {
		light: {
			level2: "none",
			level3: "none"
		},
		dark: {
			level2: "none",
			level3: "none"
		}
	},
	strong: {
		light: {
			level2: "0 4px 10px rgba(0,0,0,.22),0 12px 28px rgba(0,0,0,.26)",
			level3: "0 6px 14px rgba(0,0,0,.14),0 28px 64px rgba(0,0,0,.34)"
		},
		dark: {
			level2: "0 4px 10px rgba(0,0,0,.6),0 12px 28px rgba(0,0,0,.7)",
			level3: "0 6px 14px rgba(0,0,0,.6),0 32px 80px rgba(0,0,0,.85)"
		}
	}
};
function headerTint(accent, window, text, quiet) {
	for (let amount = .22; amount > .02; amount -= .04) {
		const tint = laid(accent, window, amount);
		if (contrast(text, tint) >= 4.5 && contrast(quiet, tint) >= 3) return tint;
	}
	return window;
}
function chatLookTokens(own, appearance, colours) {
	const tokens = {};
	if (own === null) return tokens;
	if (own.shadow === "none" || own.shadow === "strong") {
		const shadow = SHADOWS[own.shadow][appearance];
		tokens["--sys-elevation-level2"] = shadow.level2;
		tokens["--sys-elevation-level3"] = shadow.level3;
	}
	if (own.header_style === "gradient") tokens["--sys-color-surface-container-high"] = headerTint(colours.accent, colours.window, colours.text, colours.quiet);
	return tokens;
}
var NO_ANALYTICS = {
	ga4: false,
	data_layer: false,
	include_message_text: false
};
var FALLBACK_SKIN = {
	start_from: "falcon",
	mode: "device",
	light: {
		accent: "#334eb2",
		window: "#f6f7f9",
		text: "#202a36",
		message: "#ecf0f6",
		visitor_message: "#e5eaff"
	},
	dark: {
		accent: "#adbcf2",
		window: "#151b23",
		text: "#e6ebf2",
		message: "#1f2732",
		visitor_message: "#2b3550"
	},
	font: "inter",
	corners: "rounded",
	launcher: {
		style: "bubble",
		corner: "bottom_right",
		offset_px: 24,
		label: ""
	},
	header: {
		title: "Chat",
		show_avatar: false
	},
	powered_by_falcon: true,
	revision: "1",
	synthetic: true,
	remember_window_position: false
};
var FALLBACK_ENTRY = {
	greeting: "",
	suggestedQuestions: [],
	acceptImages: false,
	hasVoice: false,
	hasRealtimeText: false
};
function answeringPortrait(who, baseUrl) {
	return {
		name: who.speaks === "on_behalf" ? "Assistant for " + who.name : who.name,
		...who.speaks === "on_behalf" ? { speaksFor: who.name } : {},
		src: who.headshot_url === void 0 ? null : (baseUrl ?? "") + who.headshot_url
	};
}
function windowPortrait(who, portrait, baseUrl) {
	return who ? answeringPortrait(who, baseUrl) : portrait;
}
var initialOf = (text) => (text.trim()[0] ?? "").toUpperCase();
var portraitInitial = (portrait, title) => initialOf(portrait?.speaksFor ?? portrait?.name ?? title);
var NOTHING_READ = {
	skin: FALLBACK_SKIN,
	entry: FALLBACK_ENTRY,
	companyTheme: null,
	analytics: NO_ANALYTICS,
	webChat: null,
	portrait: null
};
var TRANSIENT = new Set([
	408,
	425,
	429
]);
async function readComposition(agent, baseUrl = "", entry, fetcher = fetch) {
	const where = baseUrl + "/v1/agents/" + encodeURIComponent(agent) + "/composition" + (entry === void 0 ? "" : "?entry=" + entry);
	try {
		const answer = await fetcher(where, { credentials: "omit" });
		if (!answer.ok) return answer.status >= 400 && answer.status < 500 && !TRANSIENT.has(answer.status) ? { kind: "refused" } : { kind: "failed" };
		return {
			kind: "read",
			composition: compositionFrom(await answer.json(), baseUrl)
		};
	} catch {
		return { kind: "failed" };
	}
}
var READ_RETRY_MS = [
	1e3,
	3e3,
	1e4
];
var pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function readUntilAnswered(read, { retries = READ_RETRY_MS, wait = pause, wanted = () => true } = {}) {
	let found = await read();
	for (const ms of retries) {
		if (found.kind !== "failed" || !wanted()) return found;
		await wait(ms);
		if (!wanted()) return found;
		found = await read();
	}
	return found;
}
function compositionFrom(found, baseUrl) {
	return {
		skin: found.skin,
		entry: {
			greeting: found.greeting,
			suggestedQuestions: found.suggested_questions,
			acceptImages: found.accept_images,
			upload: {
				accept_images: found.accept_images,
				...found.accept_audio === void 0 ? {} : { accept_audio: found.accept_audio },
				...found.upload_max_bytes === void 0 ? {} : { upload_max_bytes: found.upload_max_bytes },
				...found.audio_max_bytes === void 0 ? {} : { audio_max_bytes: found.audio_max_bytes }
			},
			hasVoice: found.voice?.available === true,
			hasRealtimeText: found.voice?.text_only_available === true,
			...found.voice?.available === true || found.voice?.text_only_available === true ? {
				...found.voice.available === true && found.voice.recording_notice_available === true && { recordingNoticeAvailable: true },
				voices: found.voice.choices,
				defaultVoice: found.voice.default_voice
			} : {}
		},
		analytics: found.analytics,
		webChat: found.web_chat === void 0 ? null : webChatFrom(found.web_chat),
		portrait: found.answering_identity === void 0 ? null : answeringPortrait(found.answering_identity, baseUrl),
		companyTheme: found.skin.start_from === "company" ? {
			light: trimToUsed(found.company_theme.light),
			dark: trimToUsed(found.company_theme.dark)
		} : null
	};
}
function deliver(to, event) {
	if (to === void 0) return;
	try {
		to(event);
	} catch {}
}
function guarded(name, call, fallback, report) {
	try {
		return call();
	} catch (thrown) {
		report({
			type: "client.override_failed",
			override: name,
			reason: "threw",
			...thrown instanceof Error ? { error: thrown.message } : {}
		});
		return fallback();
	}
}
async function guardedAsync(name, call, fallback, report) {
	try {
		return await call();
	} catch (thrown) {
		report({
			type: "client.override_failed",
			override: name,
			reason: "threw",
			...thrown instanceof Error ? { error: thrown.message } : {}
		});
		return fallback;
	}
}
function translated(words, overrides, report) {
	const translate = overrides?.translate;
	if (translate === void 0) return words;
	const laid = Object.fromEntries(Object.entries(words));
	for (const [key, value] of Object.entries(words)) {
		if (typeof value !== "string") continue;
		laid[key] = guarded("translate", () => {
			const said = translate(key, value);
			return typeof said === "string" ? said : value;
		}, () => value, report);
	}
	return laid;
}
var NONE$1 = Object.freeze({});
var keyOf = (vars) => vars === void 0 ? "" : JSON.stringify(Object.entries(vars).map(([name, value]) => [
	name,
	typeof value,
	String(value)
]).sort(([a = ""], [b = ""]) => a < b ? -1 : 1));
var HeldVars = class {
	#key = "";
	#mine = NONE$1;
	#by;
	#chat = null;
	#agent = "";
	#sent = NONE$1;
	#owed = false;
	#waiting = null;
	#tell;
	constructor(tell) {
		this.#tell = tell;
	}
	give(vars) {
		const key = keyOf(vars);
		if (key === this.#key) return;
		this.#key = key;
		const next = this.#checked(vars ?? NONE$1);
		const chat = this.#chat;
		if (chat === null || this.#owed) {
			this.#mine = next;
			this.#by = void 0;
		} else if (chat.identifying || chat.unsure) this.#waiting = {
			vars: next,
			by: chat.named
		};
		else chat.setVars(next);
	}
	toConnect(agent, asks = false, kept = false) {
		if (this.#chat !== null) this.closed(this.#chat);
		this.#agent = agent;
		this.#waiting = null;
		this.#owed = asks && (kept || Boolean(this.#by));
		this.#sent = this.#mine;
		return this.#owed ? NONE$1 : this.#mine;
	}
	opened(chat) {
		this.#chat = chat;
		if (!this.#owed && this.#mine !== this.#sent) chat.setVars(this.#mine);
		chat.on("vars", (problem) => this.#tell(problem));
		chat.on("identifying", (busy, outcome) => {
			if (busy || this.#chat !== chat) return;
			if (outcome === "passed") this.#settle(chat);
			const waiting = this.#waiting;
			if (waiting === null || chat.unsure || chat.identifying) return;
			this.#waiting = null;
			if (waiting.by === chat.named) chat.setVars(waiting.vars);
		});
	}
	closed(chat) {
		if (this.#chat !== chat) return;
		if (!this.#owed) {
			this.#mine = chat.vars;
			this.#by = chat.named;
		}
		this.#chat = null;
		this.#waiting = null;
	}
	left() {
		if (this.#owed && this.#by === void 0) return;
		this.#mine = NONE$1;
		this.#by = void 0;
		this.#owed = false;
	}
	async says(chat, proof) {
		const person = proof === "" ? "" : personKey(this.#agent, proof);
		const given = this.#owed && this.#fits(person) ? { vars: this.#mine } : {};
		if (proof === "") await chat.signOut({
			ifNamed: true,
			...given
		});
		else await chat.identify(proof, given);
		this.#settle(chat);
	}
	sendable(chat, message) {
		if (message.vars === void 0) return message;
		try {
			varHeaders({
				...chat.vars,
				...message.vars
			});
			return message;
		} catch (problem) {
			this.#invalid(problem);
			const { vars: _left, ...rest } = message;
			return rest;
		}
	}
	#fits(person) {
		return this.#by === void 0 || carries(this.#by, person);
	}
	#settle(chat) {
		if (!this.#owed || this.#chat !== chat) return;
		if (chat.identifying || chat.unsure) return;
		this.#owed = false;
		if (this.#fits(chat.named)) chat.setVars(this.#mine);
		this.#mine = NONE$1;
		this.#by = void 0;
	}
	#invalid(problem) {
		this.#tell({
			kind: "invalid",
			error: problem instanceof Error ? problem.message : ""
		});
	}
	#checked(vars) {
		try {
			return takeVars(vars);
		} catch (problem) {
			this.#invalid(problem);
			return NONE$1;
		}
	}
};
var PATHS = {
	attach: "M20 11.5 11.7 19.8a5 5 0 0 1-7-7l8.3-8.3a3.3 3.3 0 1 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7",
	more: "M5 12h.1M12 12h.1M19 12h.1",
	cross: "M6 6l12 12M18 6 6 18",
	send: "M12 19V5M5.5 11.5 12 5l6.5 6.5",
	newChat: "M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M18.4 3.6a2 2 0 0 1 2.9 2.9l-8.8 8.8L9 16l.7-3.5z",
	mic: "M12 2.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
	micOff: "M12 2.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 3l16 18",
	audio: "M3 12h2M7 8v8M11 4v16M15 8v8M19 10v4M21 12h0",
	soundOn: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
	soundOff: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm12 0 5 5M21 9.5l-5 5",
	camera: "M3 7h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM15 11l7-4v10l-7-4",
	cameraOff: "M3 7h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM15 11l7-4v10l-7-4M3 3l18 18",
	flip: "M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4",
	play: "M7 4.5v15l12-7.5z",
	pause: "M8 5v14M16 5v14",
	file: "M6 3h8l5 5v13H6zM14 3v5h5",
	phone: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2"
};
function Icon({ name, color, size = 22 }) {
	return jsx(Svg, {
		width: size,
		height: size,
		viewBox: "0 0 24 24",
		fill: "none",
		accessibilityElementsHidden: true,
		importantForAccessibility: "no-hide-descendants",
		children: jsx(Path, {
			d: PATHS[name],
			stroke: color,
			strokeWidth: name === "more" ? 3 : 1.8,
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})
	});
}
var STILL_OPACITY = .3;
var RINGS = [
	3,
	2,
	1
];
var DISC = 104;
function CallScreen({ voice, call, theme, words, portrait, title, said }) {
	const stage = callStage(voice.phase, voice.state, voice.muted);
	const line = captionLine(voice.captions, said);
	const live = voice.phase === "live";
	const camera = useCamera(live ? voice.video : void 0, words);
	const loud = useSyncExternalStore(call.onLoud, () => call.loud);
	useEffect(() => {
		if (live) call.loudspeaker(call.loud);
	}, [call, live]);
	return jsxs(View, {
		style: [styles$4.screen, { backgroundColor: theme.color.window }],
		accessibilityLabel: words.voicePanel,
		children: [
			live ? jsxs(View, {
				style: styles$4.tools,
				children: [
					camera.offered ? jsx(Tool, {
						icon: camera.on ? "cameraOff" : "camera",
						label: camera.on ? words.stopCamera : words.shareCamera,
						on: camera.on,
						disabled: camera.busy,
						theme,
						onPress: camera.toggle
					}) : null,
					camera.on && call.flip !== void 0 ? jsx(Tool, {
						icon: "flip",
						label: words.flipCamera,
						theme,
						onPress: () => void call.flip?.().catch(camera.failed)
					}) : null,
					jsx(Tool, {
						icon: "phone",
						label: words.loudspeaker,
						on: loud,
						theme,
						onPress: () => call.loudspeaker(!loud)
					}),
					jsx(Tool, {
						icon: voice.audioMuted ? "soundOff" : "soundOn",
						label: words.muteAudio,
						on: voice.audioMuted,
						theme,
						onPress: () => voice.muteAudio(!voice.audioMuted)
					})
				]
			}) : null,
			camera.on ? jsx(View, {
				style: [styles$4.preview, { borderRadius: theme.corner.bubble }],
				children: jsx(call.Preview, { style: StyleSheet.absoluteFill })
			}) : jsx(Orb, {
				stage,
				voice,
				theme,
				portrait,
				initial: portraitInitial(portrait, title)
			}),
			jsx(Text, {
				accessibilityLiveRegion: "polite",
				style: [styles$4.status, { color: theme.color.quiet }],
				children: statusOf(stage, words)
			}),
			camera.problem === null ? null : jsx(Text, {
				accessibilityRole: "alert",
				style: { color: theme.color.text },
				children: camera.problem
			}),
			camera.problem !== words.pickDenied ? null : jsx(Pressable, {
				accessibilityRole: "button",
				hitSlop: 10,
				onPress: () => void Linking.openSettings(),
				children: jsx(Text, {
					style: { color: theme.color.action },
					children: words.settings
				})
			}),
			voice.phase === "choosing" ? jsx(View, {
				style: styles$4.choices,
				children: voice.choices.map((one) => jsx(Pressable, {
					accessibilityRole: "button",
					onPress: () => voice.choose(one),
					style: [styles$4.choice, {
						borderColor: theme.color.line,
						borderRadius: Math.min(20, theme.corner.full)
					}],
					children: jsx(Text, {
						style: {
							color: theme.color.text,
							fontSize: 16
						},
						children: one === "feminine" ? words.feminineVoice : words.masculineVoice
					})
				}, one))
			}) : jsxs(View, {
				style: styles$4.line,
				children: [
					voice.audioMuted ? jsx(Text, {
						style: { color: theme.color.quiet },
						children: words.voiceAudioMuted
					}) : null,
					line === null ? null : jsx(Text, {
						accessibilityLabel: (line.from === "agent" ? words.fromAgent : words.fromVisitor) + ": " + line.text,
						accessibilityLiveRegion: voice.audioMuted ? "polite" : "none",
						style: [styles$4.caption, { color: line.live ? theme.color.text : theme.color.quiet }],
						children: lastWords(line.text)
					}),
					live && voice.choices.length > 1 ? jsx(Pressable, {
						accessibilityRole: "button",
						hitSlop: 10,
						onPress: voice.changeVoice,
						children: jsx(Text, {
							style: { color: theme.color.action },
							children: words.changeVoice
						})
					}) : null
				]
			})
		]
	});
}
function CallControls({ voice, theme, words }) {
	const choosing = voice.phase === "choosing";
	return jsxs(View, {
		style: styles$4.controls,
		children: [choosing ? null : jsx(Tool, {
			icon: voice.muted ? "micOff" : "mic",
			label: words.muteVoice,
			on: voice.muted,
			disabled: voice.phase !== "live",
			theme,
			onPress: () => voice.mute(!voice.muted)
		}), jsx(Pressable, {
			accessibilityRole: "button",
			accessibilityLabel: choosing ? words.voiceBack : words.stopVoice,
			onPress: voice.stop,
			style: [styles$4.end, choosing && { backgroundColor: theme.color.mark }],
			children: jsx(Icon, {
				name: "cross",
				color: choosing ? theme.color.onMark : "#ffffff",
				size: 20
			})
		})]
	});
}
function Tool({ icon, label, on, disabled = false, theme, onPress }) {
	return jsx(Pressable, {
		accessibilityRole: "button",
		accessibilityLabel: label,
		accessibilityState: {
			disabled,
			...on === void 0 ? {} : { selected: on }
		},
		disabled,
		hitSlop: 4,
		onPress,
		style: [
			styles$4.tool,
			on === true && { backgroundColor: theme.color.mark },
			disabled && styles$4.off
		],
		children: jsx(Icon, {
			name: icon,
			color: on === true ? theme.color.onMark : theme.color.text
		})
	});
}
function Orb({ stage, voice, theme, portrait, initial }) {
	const [failed, setFailed] = useState(null);
	const rings = useRef(RINGS.map(() => ({
		scale: new Animated.Value(1),
		shade: new Animated.Value(0)
	}))).current;
	const levels = useRef(voice.levels);
	levels.current = voice.levels;
	useEffect(() => {
		let frame = 0;
		let level = 0;
		let before = Date.now();
		let calm = false;
		AccessibilityInfo.isReduceMotionEnabled().then((less) => {
			calm = less;
		});
		const draw = () => {
			const now = Date.now();
			level = eased(level, drivenBy(stage, levels.current()), now - before);
			before = now;
			RINGS.forEach((ring, index) => {
				const look = ringLook(stage, ring, calm ? 0 : level);
				const one = rings[index];
				const scale = /scale\(([\d.]+)\)/.exec(look.transform);
				one.scale.setValue(scale ? Number(scale[1]) : 1);
				one.shade.setValue(look.opacity === "" ? STILL_OPACITY : Number(look.opacity) + (calm ? calmStep(level) * .08 : 0));
			});
			frame = requestAnimationFrame(draw);
		};
		draw();
		return () => cancelAnimationFrame(frame);
	}, [stage, rings]);
	const src = portrait?.src ?? null;
	return jsxs(View, {
		style: styles$4.orb,
		importantForAccessibility: "no-hide-descendants",
		accessibilityElementsHidden: true,
		children: [rings.map(({ scale, shade }, index) => jsx(Animated.View, { style: [styles$4.ring, {
			borderColor: theme.color.action,
			backgroundColor: stage === "speaking" ? theme.color.action : "transparent",
			opacity: shade,
			transform: [{ scale }]
		}] }, RINGS[index])), jsx(View, {
			style: [styles$4.disc, { backgroundColor: theme.color.mark }],
			children: src !== null && src !== failed ? jsx(Image, {
				source: { uri: src },
				onError: () => setFailed(src),
				style: styles$4.face
			}) : jsx(Text, {
				style: [styles$4.initial, { color: theme.color.onMark }],
				children: initial
			})
		})]
	});
}
function useCamera(video, words) {
	const [on, setOn] = useState(false);
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState(null);
	const said = useRef(words);
	said.current = words;
	useEffect(() => {
		setOn(false);
		if (video === void 0) return;
		return video.onChange((source, reason) => {
			setOn(source !== null);
			if (reason === "background") setProblem(said.current.cameraStopped);
			else if (reason === "permission") setProblem(said.current.pickDenied);
			else if (reason === "failed") setProblem(said.current.cameraFailed);
		});
	}, [video]);
	const failed = useCallback(() => setProblem(said.current.cameraFailed), []);
	return {
		offered: video?.sources.includes("camera") === true,
		on,
		busy,
		problem,
		failed,
		toggle() {
			if (video === void 0 || busy) return;
			setProblem(null);
			setBusy(true);
			video.share(on ? null : "camera").catch((thrown) => thrown instanceof Error && thrown.name === "NotAllowedError" ? setProblem(said.current.pickDenied) : failed()).finally(() => setBusy(false));
		}
	};
}
var styles$4 = StyleSheet.create({
	screen: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 18,
		padding: 20
	},
	tools: {
		position: "absolute",
		top: 10,
		right: 12,
		flexDirection: "row",
		gap: 6,
		zIndex: 1
	},
	tool: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center"
	},
	off: { opacity: .4 },
	preview: {
		width: "100%",
		flex: 1,
		marginTop: 48,
		overflow: "hidden",
		backgroundColor: "#000000"
	},
	orb: {
		width: 220,
		height: 220,
		alignItems: "center",
		justifyContent: "center"
	},
	ring: {
		position: "absolute",
		width: DISC,
		height: DISC,
		borderRadius: DISC / 2,
		borderWidth: 1.5
	},
	disc: {
		width: DISC,
		height: DISC,
		borderRadius: DISC / 2,
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden"
	},
	face: {
		width: DISC,
		height: DISC
	},
	initial: {
		fontSize: 40,
		fontWeight: "600"
	},
	status: { fontSize: 15 },
	line: {
		minHeight: 72,
		alignItems: "center",
		gap: 10
	},
	caption: {
		fontSize: 18,
		lineHeight: 25,
		textAlign: "center"
	},
	choices: {
		flexDirection: "row",
		gap: 10
	},
	choice: {
		minHeight: 44,
		justifyContent: "center",
		paddingHorizontal: 20,
		borderWidth: 1
	},
	controls: {
		flexDirection: "row",
		alignItems: "center",
		gap: 2
	},
	end: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#c62828"
	}
});
var MOST_FILES = 5;
var DEFAULT_BYTES = 0xa00000;
function Composer({ theme, words, placeholder, uploadEntry, busy, drafts, hidden, suggestions, suggestionTurn, onSend, onSuggestion, bottom, children }) {
	const [{ text, files }, write] = useDraft(drafts, hidden);
	const [focused, setFocused] = useState(false);
	const [dismissed, setDismissed] = useState();
	const [choosing, setChoosing] = useState(false);
	const [trouble, setTrouble] = useState();
	const accept = pickerAccept(uploadEntry);
	const ready = text.trim() !== "" || files.length > 0;
	const pick = async (from) => {
		setChoosing(false);
		setTrouble(void 0);
		if (Platform.OS === "ios") await new Promise((done) => setTimeout(done, 350));
		const max = uploadEntry.upload_max_bytes ?? DEFAULT_BYTES;
		const by = drafts.writer;
		try {
			const found = await pickFiles(from, {
				accept,
				maxBytes: max,
				audioMaxBytes: uploadEntry.audio_max_bytes ?? max,
				max: MOST_FILES - files.length
			});
			if (found.kind === "cancelled" || !carries(by, drafts.writer)) return;
			if (found.kind === "denied") return setTrouble({
				said: words.pickDenied,
				settings: true
			});
			write({ files: [...drafts.now().files, ...found.files].slice(0, MOST_FILES) });
			if (found.kind === "refused") setTrouble({
				said: words.refused(found.names),
				settings: false
			});
		} catch {
			setTrouble({
				said: words.failed,
				settings: false
			});
		}
	};
	const submit = () => {
		if (busy || !ready) return;
		onSend(text.trim(), files);
		write({
			text: "",
			files: []
		});
		setTrouble(void 0);
	};
	const offered = focused && !text && files.length === 0 && dismissed !== suggestionTurn ? suggestions : [];
	const images = uploadEntry.accept_images !== false;
	return jsxs(View, {
		style: {
			backgroundColor: theme.color.window,
			paddingBottom: bottom
		},
		children: [
			offered.length === 0 ? null : jsx(View, {
				style: styles$3.offered,
				accessibilityLabel: words.suggested,
				children: offered.map((one) => jsx(Pressable, {
					accessibilityRole: "button",
					onPress: () => onSuggestion(one),
					style: ({ pressed }) => [styles$3.suggestion, {
						borderColor: theme.color.line,
						backgroundColor: theme.color.agent,
						borderRadius: Math.min(18, theme.corner.full),
						opacity: pressed ? .7 : 1
					}],
					children: jsx(Text, {
						style: { color: theme.color.onAgent },
						children: one
					})
				}, one))
			}),
			trouble === void 0 ? null : jsxs(View, {
				style: styles$3.trouble,
				accessibilityRole: "alert",
				children: [jsx(Text, {
					style: {
						color: theme.color.text,
						flexShrink: 1
					},
					children: trouble.said
				}), trouble.settings ? jsx(Pressable, {
					accessibilityRole: "button",
					hitSlop: 8,
					onPress: () => void Linking.openSettings(),
					children: jsx(Text, {
						style: {
							color: theme.color.action,
							fontWeight: "600"
						},
						children: words.settings
					})
				}) : null]
			}),
			jsxs(View, {
				style: [styles$3.field, {
					borderColor: focused ? theme.color.action : theme.color.line,
					backgroundColor: theme.color.agent,
					borderRadius: Math.min(22, theme.corner.bubble + 6)
				}],
				children: [files.length === 0 ? null : jsx(ScrollView, {
					horizontal: true,
					keyboardShouldPersistTaps: "handled",
					showsHorizontalScrollIndicator: false,
					accessibilityLabel: words.attachedFiles(files.length),
					contentContainerStyle: styles$3.chosen,
					children: files.map((file) => jsxs(View, {
						style: [styles$3.file, { borderColor: theme.color.line }],
						children: [
							file.type.startsWith("image/") ? jsx(Image, {
								source: { uri: file.uri },
								style: styles$3.thumb
							}) : jsx(Icon, {
								name: isAudioFile(file.type) ? "audio" : "file",
								color: theme.color.quiet,
								size: 18
							}),
							jsx(Text, {
								numberOfLines: 1,
								style: [styles$3.fileName, { color: theme.color.onAgent }],
								children: file.name
							}),
							jsx(Pressable, {
								accessibilityRole: "button",
								accessibilityLabel: words.removeFile(file.name),
								hitSlop: 12,
								onPress: () => write({ files: files.filter((one) => one !== file) }),
								children: jsx(Icon, {
									name: "cross",
									color: theme.color.quiet,
									size: 16
								})
							})
						]
					}, file.uri))
				}), jsxs(View, {
					style: styles$3.line,
					children: [
						accept === "" ? null : jsx(Pressable, {
							accessibilityRole: "button",
							accessibilityLabel: words.attach,
							disabled: files.length >= MOST_FILES,
							onPress: () => setChoosing(true),
							style: styles$3.button,
							children: jsx(Icon, {
								name: "attach",
								color: theme.color.quiet
							})
						}),
						jsx(TextInput, {
							multiline: true,
							value: text,
							placeholder,
							placeholderTextColor: theme.color.quiet,
							accessibilityLabel: placeholder,
							onFocus: () => setFocused(true),
							onBlur: () => setFocused(false),
							onChangeText: (next) => {
								write({ text: next });
								if (next !== "") setDismissed(suggestionTurn);
							},
							style: [styles$3.input, {
								color: theme.color.onAgent,
								fontFamily: theme.font
							}]
						}),
						children,
						jsx(Pressable, {
							accessibilityRole: "button",
							accessibilityLabel: words.send,
							accessibilityState: { disabled: busy || !ready },
							disabled: busy || !ready,
							onPress: submit,
							style: [styles$3.send, {
								backgroundColor: ready ? theme.color.action : "transparent",
								borderRadius: Math.min(18, theme.corner.full)
							}],
							children: jsx(Icon, {
								name: "send",
								color: ready ? theme.color.onAction : theme.color.quiet,
								size: 20
							})
						})
					]
				})]
			}),
			jsxs(Modal, {
				visible: choosing,
				transparent: true,
				animationType: "slide",
				onRequestClose: () => setChoosing(false),
				children: [jsx(Pressable, {
					style: styles$3.behind,
					accessibilityLabel: words.cancel,
					onPress: () => setChoosing(false)
				}), jsxs(View, {
					style: [styles$3.sheet, {
						backgroundColor: theme.color.window,
						paddingBottom: bottom + 12
					}],
					children: [[...images ? [["photos", words.photos], ["camera", words.camera]] : [], ["files", words.files]].map(([from, label]) => jsx(Pressable, {
						accessibilityRole: "button",
						onPress: () => void pick(from),
						style: [styles$3.choice, { borderColor: theme.color.line }],
						children: jsx(Text, {
							style: [styles$3.choiceText, { color: theme.color.text }],
							children: label
						})
					}, from)), jsx(Pressable, {
						accessibilityRole: "button",
						onPress: () => setChoosing(false),
						style: styles$3.choice,
						children: jsx(Text, {
							style: [styles$3.choiceText, { color: theme.color.quiet }],
							children: words.cancel
						})
					})]
				})]
			})
		]
	});
}
var styles$3 = StyleSheet.create({
	offered: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		paddingHorizontal: 12,
		paddingTop: 8
	},
	suggestion: {
		paddingHorizontal: 14,
		paddingVertical: 9,
		borderWidth: 1
	},
	trouble: {
		flexDirection: "row",
		gap: 12,
		paddingHorizontal: 16,
		paddingVertical: 8
	},
	field: {
		marginHorizontal: 12,
		marginVertical: 8,
		borderWidth: 1
	},
	chosen: {
		gap: 8,
		padding: 8
	},
	file: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		maxWidth: 220,
		padding: 6,
		borderWidth: 1,
		borderRadius: 10
	},
	thumb: {
		width: 32,
		height: 32,
		borderRadius: 6
	},
	fileName: {
		flexShrink: 1,
		fontSize: 13
	},
	line: {
		flexDirection: "row",
		alignItems: "flex-end",
		padding: 4
	},
	button: {
		width: 40,
		height: 40,
		alignItems: "center",
		justifyContent: "center"
	},
	input: {
		flex: 1,
		maxHeight: 132,
		minHeight: 40,
		paddingHorizontal: 8,
		paddingTop: 10,
		paddingBottom: 10,
		fontSize: 16
	},
	send: {
		width: 36,
		height: 36,
		margin: 2,
		alignItems: "center",
		justifyContent: "center"
	},
	behind: {
		flex: 1,
		backgroundColor: "rgba(0,0,0,0.4)"
	},
	sheet: {
		paddingTop: 6,
		borderTopLeftRadius: 16,
		borderTopRightRadius: 16
	},
	choice: {
		minHeight: 52,
		justifyContent: "center",
		paddingHorizontal: 20,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderColor: "transparent"
	},
	choiceText: { fontSize: 17 }
});
var EARLIER = "earlier-";
var finishedWords = (messages) => messages.filter((one) => one.done && !one.id.startsWith("earlier-")).slice(-100);
var lastReply = (messages) => messages.findLast((one) => one.from === "agent" && one.done !== false && !one.id.startsWith("earlier-"));
var carriedOn = (messages, same) => same ? messages.map((one) => ({
	...one,
	done: one.done ?? true
})) : messages.filter((one) => one.done !== false || one.from === "visitor").map((one) => ({
	...one,
	id: one.id.startsWith("earlier-") ? one.id : EARLIER + one.id,
	done: true
}));
var named = (scope) => "falcon-chat-" + encodeURIComponent([
	scope.baseUrl,
	scope.agent,
	scope.person ?? ""
].join("|")).replaceAll("%", "_");
var at = (name) => new File(Paths.document, name + ".json");
function read(name) {
	try {
		const file = at(name);
		return file.exists ? JSON.parse(file.textSync()) : null;
	} catch {
		return null;
	}
}
function write(name, value) {
	try {
		at(name).write(JSON.stringify(value));
	} catch {}
}
var keptWords = {
	load: (scope) => read(named(scope)),
	save(scope, conversation, finished) {
		if (finished.length > 0) write(named(scope), {
			conversation,
			at: Date.now(),
			messages: finished.map(({ id, from, text }) => ({
				id,
				from,
				text
			}))
		});
	},
	forget(scope) {
		try {
			const file = at(named(scope));
			if (file.exists) file.delete();
		} catch {}
	}
};
var PREFERENCES = "falcon-chat-preferences";
var preferences = {
	getItem: (key) => read(PREFERENCES)?.[key] ?? null,
	setItem: (key, value) => write(PREFERENCES, {
		...read(PREFERENCES),
		[key]: value
	}),
	removeItem(key) {
		const { [key]: _gone, ...rest } = read(PREFERENCES) ?? {};
		write(PREFERENCES, rest);
	}
};
var FALLBACK = "#808080";
function chatTheme({ skin, webChat, companyTheme }, deviceIsDark, font) {
	const { skin: drawn, appearance } = windowLook(skin, webChat, deviceIsDark);
	const base = startingPoints(skin.start_from, companyTheme)[appearance];
	const colours = drawn[appearance];
	const skinned = skinTokens(drawn, appearance, base);
	const tokens = {
		...skinned,
		...webChat === null ? {} : webChatTokens(webChat, colours),
		...webChat === null ? {} : chatLookTokens(webChat.skin, appearance, {
			accent: webChat.mainColor ?? colours.accent,
			window: colours.window,
			text: colours.text,
			quiet: skinned["--sys-color-on-surface-variant"] ?? colours.text
		})
	};
	const color = (role) => tokens["--sys-color-" + role] ?? FALLBACK;
	const px = (role) => parseFloat(tokens["--sys-shape-corner-" + role] ?? "0") || 0;
	return {
		dark: appearance === "dark",
		color: {
			window: color("surface"),
			text: color("on-surface"),
			quiet: color("on-surface-variant"),
			line: color("outline-variant"),
			agent: color("surface-container"),
			onAgent: color("on-surface"),
			visitor: color("primary-container"),
			onVisitor: color("on-primary-container"),
			mark: color("secondary-container"),
			onMark: color("on-secondary-container"),
			primary: color("primary"),
			onPrimary: color("on-primary"),
			action: color("secondary"),
			onAction: color("on-secondary"),
			headerTint: color("surface-container-high")
		},
		fill: tokens["--falcon-chat-main-fill"] ?? null,
		header: headerStyleFor(webChat?.skin ?? null, !!webChat?.mainColor),
		flat: webChat?.skin?.message_style === "flat",
		corner: {
			tail: px("extra-small"),
			control: px("small"),
			bubble: px("medium"),
			full: px("full")
		},
		font
	};
}
function filled(theme, flat) {
	return theme.fill === null ? { backgroundColor: flat } : {
		backgroundColor: flat,
		experimental_backgroundImage: theme.fill
	};
}
function Media({ files, theme, words, allowDownloads, quiet }) {
	const [open, setOpen] = useState(null);
	const gallery = files.filter((file) => !file.unavailable && (file.kind === "image" || file.kind === "video"));
	return jsxs(View, {
		style: styles$2.list,
		children: [files.map((file, index) => {
			const key = String(index) + file.name;
			if (file.unavailable) return jsx(Text, {
				style: [styles$2.gone, { color: theme.color.quiet }],
				children: file.name + ": " + words.fileGone
			}, key);
			if (file.kind === "audio") return jsx(Audio, {
				file,
				theme,
				words,
				quiet
			}, key);
			if (file.kind === "document") return jsx(FileRow, {
				file,
				theme,
				words,
				link: allowDownloads ? file.download_link ?? file.link : null
			}, key);
			return jsx(Pressable, {
				accessibilityRole: "imagebutton",
				accessibilityLabel: words.openFile(file.alt ?? file.name),
				onPress: () => setOpen(gallery.indexOf(file)),
				style: [styles$2.preview, {
					borderRadius: theme.corner.bubble,
					backgroundColor: theme.color.agent
				}],
				children: file.kind === "image" ? jsx(Picture, {
					link: file.link,
					gone: file.name + ": " + words.fileGone,
					ink: theme.color.quiet,
					resizeMode: "cover"
				}) : jsxs(View, {
					style: styles$2.centre,
					children: [jsx(Icon, {
						name: "play",
						color: theme.color.onAgent,
						size: 40
					}), jsx(Text, {
						numberOfLines: 1,
						style: { color: theme.color.quiet },
						children: file.name
					})]
				})
			}, key);
		}), open === null ? null : jsx(Viewer, {
			gallery,
			start: open,
			words,
			allowDownloads,
			quiet,
			onClose: () => setOpen(null)
		})]
	});
}
function Picture({ link, label, gone, ink, resizeMode }) {
	const [failed, setFailed] = useState(null);
	if (failed === link) return jsx(View, {
		style: styles$2.centre,
		children: jsx(Text, {
			style: {
				color: ink,
				textAlign: "center"
			},
			children: gone
		})
	});
	return jsx(Image, {
		source: { uri: link },
		accessibilityLabel: label,
		onError: () => setFailed(link),
		style: styles$2.fill,
		resizeMode
	});
}
function FileRow({ file, theme, words, link }) {
	return jsxs(Pressable, {
		accessibilityRole: "link",
		accessibilityLabel: words.openFile(file.name),
		disabled: link === null,
		onPress: () => {
			if (link !== null) Linking.openURL(link).catch(() => void 0);
		},
		style: [styles$2.row, {
			borderColor: theme.color.line,
			borderRadius: theme.corner.bubble
		}],
		children: [jsx(Icon, {
			name: "file",
			color: theme.color.quiet
		}), jsx(Text, {
			numberOfLines: 1,
			style: [styles$2.name, { color: theme.color.text }],
			children: file.name
		})]
	});
}
var clock = (seconds) => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
function Audio({ file, theme, words, quiet }) {
	const player = useAudioPlayer({ uri: file.link });
	const status = useAudioPlayerStatus(player);
	useEffect(() => {
		if (quiet) player.pause();
	}, [quiet, player]);
	if (status.error) return jsx(Text, {
		style: [styles$2.gone, { color: theme.color.quiet }],
		children: file.name + ": " + words.fileGone
	});
	const length = status.duration || 0;
	const done = length > 0 ? Math.min(1, status.currentTime / length) : 0;
	return jsxs(View, {
		style: [styles$2.row, {
			borderColor: theme.color.line,
			borderRadius: theme.corner.bubble
		}],
		children: [
			jsx(Pressable, {
				accessibilityRole: "button",
				accessibilityLabel: (status.playing ? words.pause : words.play) + " " + file.name,
				disabled: quiet,
				hitSlop: 8,
				style: [styles$2.play, { backgroundColor: theme.color.action }],
				onPress: () => {
					if (status.playing) return player.pause();
					if (done >= 1) player.seekTo(0);
					player.play();
				},
				children: jsx(Icon, {
					name: status.playing ? "pause" : "play",
					color: theme.color.onAction,
					size: 18
				})
			}),
			jsxs(View, {
				style: styles$2.name,
				children: [jsx(Text, {
					numberOfLines: 1,
					style: { color: theme.color.text },
					children: file.name
				}), jsx(View, {
					style: [styles$2.track, { backgroundColor: theme.color.line }],
					children: jsx(View, { style: [styles$2.played, {
						backgroundColor: theme.color.action,
						width: `${Math.round(done * 100)}%`
					}] })
				})]
			}),
			jsx(Text, {
				style: { color: theme.color.quiet },
				children: clock(status.playing || done > 0 ? status.currentTime : length)
			})
		]
	});
}
function Viewer({ gallery, start, words, allowDownloads, quiet, onClose }) {
	const { width, height } = useWindowDimensions();
	const insets = useSafeAreaInsets();
	const [at, setAt] = useState(start);
	const link = allowDownloads ? gallery[at]?.download_link : void 0;
	return jsx(Modal, {
		visible: true,
		transparent: true,
		animationType: "fade",
		onRequestClose: onClose,
		children: jsxs(View, {
			style: styles$2.viewer,
			children: [jsx(FlatList, {
				data: gallery,
				horizontal: true,
				pagingEnabled: true,
				initialScrollIndex: start,
				getItemLayout: (_, index) => ({
					length: width,
					offset: width * index,
					index
				}),
				keyExtractor: (file, index) => String(index) + file.name,
				showsHorizontalScrollIndicator: false,
				onMomentumScrollEnd: (event) => setAt(Math.round(event.nativeEvent.contentOffset.x / width)),
				renderItem: ({ item, index }) => jsx(View, {
					style: {
						width,
						height
					},
					children: item.kind === "video" ? jsx(Video, {
						link: item.link,
						active: index === at && !quiet,
						gone: item.name + ": " + words.fileGone
					}) : jsx(Picture, {
						link: item.link,
						label: item.alt ?? item.name,
						gone: item.name + ": " + words.fileGone,
						ink: "#ffffff",
						resizeMode: "contain"
					})
				})
			}), jsxs(View, {
				style: [styles$2.bar, { top: insets.top + 8 }],
				children: [link === void 0 ? jsx(View, {}) : jsx(Pressable, {
					accessibilityRole: "link",
					accessibilityLabel: words.openFile(gallery[at]?.name ?? ""),
					hitSlop: 10,
					onPress: () => void Linking.openURL(link).catch(() => void 0),
					children: jsx(Icon, {
						name: "file",
						color: "#ffffff",
						size: 26
					})
				}), jsx(Pressable, {
					accessibilityRole: "button",
					accessibilityLabel: words.closeWindow,
					hitSlop: 10,
					onPress: onClose,
					children: jsx(Icon, {
						name: "cross",
						color: "#ffffff",
						size: 28
					})
				})]
			})]
		})
	});
}
function Video({ link, active, gone }) {
	const player = useVideoPlayer({ uri: link });
	const { status } = useEvent(player, "statusChange", { status: player.status });
	useEffect(() => {
		if (!active) player.pause();
	}, [active, player]);
	if (status === "error") return jsx(View, {
		style: styles$2.centre,
		children: jsx(Text, {
			style: {
				color: "#ffffff",
				textAlign: "center"
			},
			children: gone
		})
	});
	return jsx(VideoView, {
		player,
		style: styles$2.fill,
		contentFit: "contain",
		nativeControls: true
	});
}
var styles$2 = StyleSheet.create({
	list: {
		gap: 8,
		marginTop: 6
	},
	gone: { fontSize: 13 },
	preview: {
		width: 220,
		height: 220,
		overflow: "hidden"
	},
	fill: {
		flex: 1,
		width: "100%",
		height: "100%"
	},
	centre: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		padding: 12
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		minWidth: 220,
		maxWidth: 280,
		padding: 10,
		borderWidth: StyleSheet.hairlineWidth
	},
	name: {
		flex: 1,
		gap: 6
	},
	play: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center"
	},
	track: {
		height: 3,
		borderRadius: 2,
		overflow: "hidden"
	},
	played: { height: 3 },
	viewer: {
		flex: 1,
		backgroundColor: "#000000"
	},
	bar: {
		position: "absolute",
		left: 16,
		right: 16,
		flexDirection: "row",
		justifyContent: "space-between"
	}
});
function Transcript(props) {
	const { messages, greeting, theme, words, waitingFor } = props;
	const before = useRef(0);
	const newestFirst = useMemo(() => [...messages].reverse(), [messages]);
	const last = messages[messages.length - 1];
	const here = useRef(new Set());
	if (before.current === 0 && messages.length > 0) here.current = new Set(messages.some((one) => one.from === "visitor") ? messages.filter((one) => one.done).map((one) => one.id) : []);
	before.current = messages.length;
	const told = useRef(void 0);
	useEffect(() => {
		if (last === void 0 || !last.done || told.current === last.id) return;
		told.current = last.id;
		if (last.from === "agent" && !last.id.startsWith("earlier-") && !here.current.has(last.id)) AccessibilityInfo.announceForAccessibility(visibleText(last.text));
	}, [last]);
	const drawn = {
		title: props.title,
		portrait: props.portrait,
		showAvatar: props.showAvatar,
		theme,
		words,
		allowDownloads: props.allowDownloads,
		quiet: props.quiet
	};
	const hello = useMemo(() => ({
		id: "greeting",
		from: "agent",
		text: greeting,
		done: true
	}), [greeting]);
	return jsx(FlatList, {
		inverted: true,
		data: newestFirst,
		keyExtractor: (message) => message.id,
		keyboardDismissMode: "interactive",
		keyboardShouldPersistTaps: "handled",
		accessibilityLabel: words.transcript,
		contentContainerStyle: styles$1.content,
		maintainVisibleContentPosition: {
			minIndexForVisible: 0,
			autoscrollToTopThreshold: 80
		},
		renderItem: ({ item, index }) => jsx(Turn, {
			...drawn,
			message: item,
			first: newestFirst[index + 1]?.from !== item.from
		}),
		ListHeaderComponent: waitingFor === null ? void 0 : jsx(Waiting, {
			...props,
			turn: waitingFor
		}),
		ListFooterComponent: greeting === "" ? void 0 : jsx(Turn, {
			...drawn,
			message: hello,
			first: true
		}),
		style: { backgroundColor: theme.color.window }
	});
}
function Mark({ portrait, title, showAvatar, theme, shown }) {
	const [failed, setFailed] = useState(null);
	if (!showAvatar) return null;
	const src = portrait?.src ?? null;
	return jsx(View, {
		style: [
			styles$1.mark,
			{ borderRadius: Math.min(14, theme.corner.full) },
			shown && { backgroundColor: theme.color.mark }
		],
		importantForAccessibility: "no-hide-descendants",
		accessibilityElementsHidden: true,
		children: !shown ? null : src !== null && src !== failed ? jsx(Image, {
			source: { uri: src },
			onError: () => setFailed(src),
			style: [styles$1.face, { borderRadius: Math.min(14, theme.corner.full) }]
		}) : jsx(Text, {
			style: [styles$1.initial, { color: theme.color.onMark }],
			children: portraitInitial(portrait, title)
		})
	});
}
var Turn = memo(function Turn({ message, first, ...props }) {
	const { theme, words, portrait } = props;
	const mine = message.from === "visitor";
	const text = visibleText(message.text);
	const bare = theme.flat && !mine;
	const tail = first ? theme.corner.tail : theme.corner.bubble;
	return jsxs(View, {
		style: [
			styles$1.turn,
			mine && styles$1.mine,
			first && styles$1.first
		],
		children: [mine ? null : jsx(Mark, {
			...props,
			shown: first
		}), jsxs(View, {
			style: [styles$1.said, mine && styles$1.saidMine],
			children: [
				!mine && first && portrait !== null ? jsx(Text, {
					style: [styles$1.sender, { color: theme.color.quiet }],
					children: portrait.name
				}) : null,
				text === "" ? null : jsx(View, {
					accessible: true,
					accessibilityLabel: (mine ? words.fromVisitor : portrait?.name ?? words.fromAgent) + ": " + text,
					style: [
						!bare && styles$1.bubble,
						!bare && { borderRadius: theme.corner.bubble },
						!bare && (mine ? { borderTopRightRadius: tail } : {
							borderTopLeftRadius: tail,
							borderWidth: StyleSheet.hairlineWidth,
							borderColor: theme.color.line
						}),
						!bare && (mine ? filled(theme, theme.color.visitor) : { backgroundColor: theme.color.agent })
					],
					children: jsx(Text, {
						selectable: true,
						style: [styles$1.text, {
							color: mine ? theme.color.onVisitor : theme.color.onAgent,
							fontFamily: theme.font
						}],
						children: text
					})
				}),
				(message.files ?? []).map((name, index) => jsx(Text, {
					numberOfLines: 1,
					style: [styles$1.file, { color: theme.color.quiet }],
					children: name
				}, String(index) + name)),
				message.media === void 0 || message.media.length === 0 ? null : jsx(Media, {
					files: message.media,
					theme,
					words,
					allowDownloads: props.allowDownloads,
					quiet: props.quiet
				})
			]
		})]
	});
});
function Waiting({ turn, ...props }) {
	const { theme, words, waitingLines } = props;
	const [at, setAt] = useState(() => waitingStart(waitingLines, turn));
	useEffect(() => rotateWaiting(waitingLines, turn, setAt), [waitingLines, turn]);
	const line = waitingLines[at];
	return jsxs(View, {
		style: [styles$1.turn, styles$1.first],
		accessible: true,
		accessibilityLiveRegion: "polite",
		accessibilityLabel: words.writing,
		children: [
			jsx(Mark, {
				...props,
				shown: true
			}),
			jsx(View, {
				style: [
					styles$1.bubble,
					styles$1.dots,
					{
						borderRadius: theme.corner.bubble,
						backgroundColor: theme.color.agent
					}
				],
				children: [
					0,
					1,
					2
				].map((dot) => jsx(Dot, {
					order: dot,
					color: theme.color.quiet
				}, dot))
			}),
			line === void 0 ? null : jsx(Text, {
				style: [styles$1.waiting, { color: theme.color.quiet }],
				children: line
			})
		]
	});
}
function Dot({ order, color }) {
	const [shade] = useState(() => new Animated.Value(.3));
	useEffect(() => {
		let moving = null;
		let live = true;
		AccessibilityInfo.isReduceMotionEnabled().then((still) => {
			if (still || !live) return;
			const to = (toValue) => Animated.timing(shade, {
				toValue,
				duration: 420,
				useNativeDriver: true
			});
			moving = Animated.loop(Animated.sequence([
				Animated.delay(order * 160),
				to(1),
				to(.3),
				Animated.delay((2 - order) * 160)
			]));
			moving.start();
		});
		return () => {
			live = false;
			moving?.stop();
		};
	}, [order, shade]);
	return jsx(Animated.View, { style: [styles$1.dot, {
		backgroundColor: color,
		opacity: shade
	}] });
}
var styles$1 = StyleSheet.create({
	content: {
		paddingHorizontal: 14,
		paddingVertical: 12
	},
	turn: {
		flexDirection: "row",
		gap: 8,
		marginTop: 4,
		alignItems: "flex-start"
	},
	mine: { justifyContent: "flex-end" },
	first: { marginTop: 14 },
	said: {
		flexShrink: 1,
		maxWidth: "84%",
		alignItems: "flex-start"
	},
	saidMine: { alignItems: "flex-end" },
	sender: {
		fontSize: 12,
		marginBottom: 4
	},
	bubble: {
		paddingHorizontal: 13,
		paddingVertical: 9,
		overflow: "hidden"
	},
	text: {
		fontSize: 16,
		lineHeight: 22
	},
	file: {
		fontSize: 13,
		marginTop: 4
	},
	mark: {
		width: 28,
		height: 28,
		alignItems: "center",
		justifyContent: "center"
	},
	face: {
		width: 28,
		height: 28
	},
	initial: {
		fontSize: 13,
		fontWeight: "600"
	},
	dots: {
		flexDirection: "row",
		gap: 5,
		paddingVertical: 14
	},
	dot: {
		width: 6,
		height: 6,
		borderRadius: 3
	},
	waiting: {
		alignSelf: "center",
		flexShrink: 1,
		fontSize: 13
	}
});
var THINKING_MS = 6e4;
var DAY_MS = 864e5;
var APP_WAIT_MS = 15e3;
async function inTime(name, ask) {
	let limit;
	try {
		return await Promise.race([(async () => ask())(), new Promise((_, reject) => {
			limit = setTimeout(() => reject(new TooSlow(`${name} did not answer in time.`)), APP_WAIT_MS);
		})]);
	} finally {
		clearTimeout(limit);
	}
}
var TooSlow = class extends Error {};
function useComposition({ agent, baseUrl, site }) {
	const [reading, setReading] = useState({ kind: "loading" });
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let live = true;
		setReading({ kind: "loading" });
		const asSite = (url, init) => chatFetch(baseUrl, site)(url, init);
		readUntilAnswered(() => readComposition(agent, baseUrl, void 0, asSite), { wanted: () => live }).then((found) => {
			if (!live) return;
			setReading(found.kind === "read" ? {
				kind: "read",
				composition: found.composition
			} : { kind: "unavailable" });
		});
		return () => {
			live = false;
		};
	}, [
		agent,
		baseUrl,
		site,
		attempt
	]);
	return {
		...reading,
		retry: () => setAttempt((was) => was + 1)
	};
}
var NONE = [];
function useChat(address, composition, words, call, onLeave, hooks = {}) {
	const { agent, baseUrl, site, person: signedIn, session } = address;
	const scope = useMemo(() => ({
		agent,
		baseUrl,
		...signedIn === void 0 ? {} : { person: signedIn }
	}), [
		agent,
		baseUrl,
		signedIn
	]);
	const { webChat, entry } = composition;
	const days = session === void 0 ? webChat?.continueDays ?? 0 : 0;
	const whole = webChat?.replyStyle === "whole";
	const upload = useMemo(() => uploadEntryFor(entry, webChat), [entry, webChat]);
	const [chat, setChat] = useState(null);
	const [state, setState] = useState("connecting");
	const who = useRef(0);
	const [person, setPerson] = useState(0);
	const stillHere = useCallback(() => {
		const tag = who.current;
		return () => who.current === tag;
	}, []);
	const [held, setHeld] = useState({
		by: 0,
		lines: NONE
	});
	const setMessages = useCallback((change) => {
		const by = who.current;
		setHeld((was) => ({
			by,
			lines: change(was.by === by ? was.lines : NONE)
		}));
	}, []);
	const messages = held.by === who.current ? held.lines : NONE;
	const drafts = useDrafts();
	const [checking, setChecking] = useState(false);
	const [unsure, setUnsure] = useState(false);
	const [answering, setAnswering] = useState(null);
	const [problem, setProblem] = useState(null);
	const [dropped, setDropped] = useState(null);
	const [sending, setSending] = useState(false);
	const [awaiting, setAwaiting] = useState(null);
	const [ended, setEnded] = useState(false);
	const [generation, setGeneration] = useState(0);
	const sent = useRef(0);
	const latest = useRef({
		session,
		words,
		onLeave,
		hooks
	});
	latest.current = {
		session,
		words,
		onLeave,
		hooks
	};
	const [heldVars] = useState(() => new HeldVars((told) => deliver(latest.current.hooks.onVarsProblem, told)));
	useEffect(() => heldVars.give(hooks.vars), [heldVars, hooks.vars]);
	const [asking, setAsking] = useState(false);
	const cleared = useRef(true);
	const failed = useCallback((failure) => deliver(latest.current.hooks.overrides?.track, failure), []);
	const withText = composition.analytics.include_message_text;
	const events = useRef({
		began: 0,
		turns: 0,
		over: false
	});
	const counted = useRef(new Set());
	const raise = useCallback((event) => {
		const { onEvent, overrides } = latest.current.hooks;
		deliver(onEvent, event);
		deliver(overrides?.track, event);
	}, []);
	const started = useCallback((conversation) => {
		raise({
			type: "conversation.started",
			conversation,
			agent,
			channel: "widget",
			page_url: ""
		});
	}, [agent, raise]);
	const turn = useCallback((one, direction, id, text) => {
		if (counted.current.has(id)) return;
		counted.current.add(id);
		events.current.turns += 1;
		raise({
			type: "message",
			direction,
			id,
			length: text.length,
			conversation: one.conversation,
			at: new Date().toISOString(),
			...withText ? { text } : {}
		});
	}, [raise, withText]);
	const askWho = useCallback(async () => {
		const ask = latest.current.hooks.overrides?.getIdentity;
		if (ask === void 0) return null;
		return guardedAsync("getIdentity", async () => await inTime("getIdentity", ask) ?? "", null, failed);
	}, [failed]);
	const place = useRef(null);
	const proven = useRef(void 0);
	const owner = useRef("");
	const keeping = useRef(Promise.resolve());
	const keep = useCallback((one, resume) => {
		if (latest.current.session !== void 0) return;
		const { visitorId, visitorToken } = one;
		const kept = {
			visitorId,
			visitorToken,
			resume,
			usedAt: Date.now(),
			owner: owner.current
		};
		keeping.current = keeping.current.then(() => secureChatStore.save(scope, kept)).catch(() => void 0);
	}, [scope]);
	const leave = useCallback(() => {
		if (latest.current.session !== void 0) return;
		keeping.current = keeping.current.then(async () => {
			const kept = await secureChatStore.load(scope);
			if (kept !== null) await secureChatStore.save(scope, {
				...kept,
				resume: ""
			});
		}).catch(() => void 0);
	}, [scope]);
	const finished = useRef(NONE);
	const leavePerson = useCallback(() => {
		who.current += 1;
		latest.current.onLeave();
		heldVars.left();
		events.current = {
			began: Date.now(),
			turns: 0,
			over: false
		};
		place.current = null;
		proven.current = void 0;
		owner.current = "";
		finished.current = NONE;
		keptWords.forget(scope);
		setPerson(who.current);
		setAnswering(null);
		setProblem(null);
		setDropped(null);
		setSending(false);
		setAwaiting(null);
		setEnded(false);
	}, [scope, heldVars]);
	useEffect(() => {
		let live = true;
		let made = null;
		setState("connecting");
		setProblem(null);
		setDropped(null);
		setEnded(false);
		(async () => {
			try {
				await keeping.current;
				const was = place.current;
				const kept = session !== void 0 ? null : was !== null ? {
					visitorId: was.chat.visitorId,
					visitorToken: was.chat.visitorToken,
					resume: was.chat.resume,
					usedAt: Date.now(),
					owner: owner.current
				} : await secureChatStore.load(scope);
				if (was === null) owner.current = kept !== null ? kept.owner ?? "?" : owner.current || (session !== void 0 ? "?" : "");
				const fresh = was !== null || kept !== null && days > 0 && Date.now() - kept.usedAt < days * DAY_MS;
				const shown = was !== null ? {
					conversation: was.chat.conversation,
					messages: was.messages
				} : fresh ? keptWords.load(scope) : null;
				if (!fresh) keptWords.forget(scope);
				const mine = latest.current.session;
				const asks = latest.current.hooks.overrides?.getIdentity !== void 0;
				if (!asks) cleared.current = true;
				else if (was === null) cleared.current = false;
				setAsking(!cleared.current);
				const open = (resume) => connectNative({
					agent,
					baseUrl,
					site,
					uploadEntry: upload,
					vars: heldVars.toConnect(agent, asks, kept !== null),
					...mine === void 0 ? {} : { session: mine },
					...kept?.visitorId ? { visitorId: kept.visitorId } : {},
					...kept?.visitorToken ? { visitorToken: kept.visitorToken } : {},
					...resume ? { resume } : {},
					...resume && shown ? { after: lastReply(shown.messages)?.id } : {},
					...proven.current ? { proven: proven.current } : {},
					owner: {
						read: () => owner.current,
						write: (next) => {
							owner.current = next;
							if (made !== null) keep(made, days > 0 ? made.resume : "");
						}
					},
					...call === null ? {} : { call }
				});
				const resume = fresh ? kept?.resume : void 0;
				const one = await open(resume).catch((thrown) => {
					if (live && thrown instanceof PersonChanged) {
						leavePerson();
						drafts.clear();
						keeping.current = keeping.current.then(() => secureChatStore.forget(scope)).catch(() => void 0);
					}
					if (resume && thrown instanceof ChatOver) return open(void 0);
					throw thrown;
				});
				if (!live) return one.close();
				made = one;
				heldVars.opened(one);
				if (one.apart) {
					const { current } = owner;
					leavePerson();
					owner.current = current;
					drafts.clear();
				}
				drafts.turnTo(one.named);
				one.on("named", (next, still) => drafts.turnTo(next, still));
				const keepPlace = () => keep(one, days > 0 ? one.resume : "");
				keepPlace();
				const same = shown?.conversation === one.conversation;
				if (!same) keptWords.forget(scope);
				const carried = one.apart ? NONE : carriedOn((was === null ? shown?.messages : place.current?.messages) ?? [], same);
				place.current = {
					chat: one,
					messages: carried
				};
				setMessages(() => carried);
				if (!same) events.current = {
					began: Date.now(),
					turns: 0,
					over: false
				};
				for (const { id } of carried) counted.current.add(id);
				setAnswering(one.answering);
				one.on("state", (next) => {
					setState(next);
					if (next === "open") setDropped(null);
				});
				one.on("error", setDropped);
				const joinAgain = () => {
					if (!one.identifying && !one.unsure) setGeneration((n) => n + 1);
				};
				one.on("lapsed", joinAgain);
				one.on("answering", (who) => {
					keepPlace();
					setAnswering(who);
				});
				one.on("delta", ({ id, text }) => {
					if (!whole) setMessages((held) => withDelta(held, id, text));
				});
				one.on("replace", ({ id, text }) => {
					if (!whole) setMessages((held) => withReplace(held, id, text));
				});
				one.on("message", (message) => {
					if (whole && message.from === "agent" && !message.done) return;
					setMessages((held) => withMessage(held, message));
					if (message.from !== "agent" || !message.done) return;
					turn(one, "out", message.id, message.text);
				});
				one.on("identity", ({ proof }) => raise({
					type: "identified",
					proof
				}));
				one.on("visitorFinal", ({ id, text }) => setMessages((held) => confirmVisitor(held, id, text)));
				one.on("moved", keepPlace);
				let current = one.conversation;
				one.on("replaced", (conversation, refused) => {
					if (conversation === current && conversation !== "") return;
					if (current !== "" || conversation === "") {
						leavePerson();
						drafts.keepOnly(current !== "" && refused);
					}
					current = conversation;
					place.current = {
						chat: one,
						messages: NONE
					};
					keepPlace();
					setAnswering(one.answering);
					if (conversation === "") setState("connecting");
					else started(conversation);
				});
				one.on("identifying", (busy, outcome) => {
					setChecking(busy);
					if (busy) return;
					proven.current = one.proven;
					if (outcome === "passed") drafts.accepted();
					setUnsure(one.unsure === true);
					if (one.unsure) latest.current.onLeave();
					else if (one.conversation === "") setState("failed");
					else if (one.lapsed) joinAgain();
				});
				one.on("ended", ({ reason }) => {
					const { began, turns, over } = events.current;
					events.current = {
						began,
						turns,
						over: true
					};
					if (!over) raise({
						type: "conversation.ended",
						reason,
						duration: Math.round((Date.now() - began) / 1e3),
						message_count: turns
					});
					setEnded(true);
					setAwaiting(null);
					setProblem(null);
					setDropped(null);
					place.current = null;
					keptWords.forget(scope);
					keep(one, "");
				});
				if (!one.rejoined) started(one.conversation);
				if (asks) {
					setChecking(true);
					setChat(one);
					const proof = await askWho();
					if (!live) return;
					if (proof === null) one.doubt();
					else await heldVars.says(one, proof).catch(() => void 0);
					if (!live) return;
					setUnsure(one.unsure === true);
					setChecking(one.identifying);
					cleared.current = true;
					setAsking(false);
				} else setChat(one);
				const { onReady } = latest.current.hooks;
				guarded("onReady", () => onReady?.(one, (text) => sayNow.current(one, text)), () => void 0, failed);
			} catch (thrown) {
				if (!live) return;
				setState("failed");
				setProblem(thrown instanceof ChatProblem ? thrown.message : latest.current.words.failed);
			}
		})();
		return () => {
			live = false;
			if (made !== null) heldVars.closed(made);
			made?.close();
			setChat(null);
			setChecking(false);
			setUnsure(false);
			if (made?.conversation === "" || made?.identifying || made?.unsure) {
				leavePerson();
				drafts.clear();
				if (made.conversation === "") {
					owner.current = writeOwner(namedOnly(made.named));
					keep(made, "");
				}
			}
		};
	}, [
		agent,
		baseUrl,
		site,
		scope,
		session === void 0,
		upload,
		days,
		whole,
		call,
		generation
	]);
	useEffect(() => {
		if (held.by !== who.current) return;
		if (place.current === null || chat !== null && place.current.chat !== chat) return;
		place.current.messages = messages;
		if (!chat?.conversation || days <= 0 || ended) return;
		const now = finishedWords(messages);
		const before = finished.current;
		if (now.length === before.length && now.every((m, i) => m === before[i])) return;
		finished.current = now;
		keptWords.save(scope, chat.conversation, now);
	}, [
		days,
		chat,
		ended,
		scope,
		held,
		messages
	]);
	const lastSaid = messages.findLast((one) => one.from === "visitor")?.id;
	useEffect(() => {
		if (lastSaid !== void 0 && maySayCode(messages)) chat?.mayBeProved();
	}, [chat, lastSaid]);
	const last = messages[messages.length - 1];
	useEffect(() => {
		if (awaiting === null) return;
		if (last?.from === "agent") return setAwaiting(null);
		const timer = setTimeout(() => setAwaiting(null), THINKING_MS);
		return () => clearTimeout(timer);
	}, [
		awaiting,
		last?.from,
		last?.id
	]);
	const deliverTo = useCallback((one, message) => {
		if (!one.conversation || one.unsure) return;
		const here = stillHere();
		const id = "visitor-" + String(Date.now()) + "-" + String(++sent.current);
		setMessages((held) => withVisitor(held, id, message.text, message.files ?? []));
		turn(one, "in", id, message.text);
		setAwaiting(id);
		setSending(true);
		setProblem(null);
		one.send(message, id).catch((thrown) => {
			if (!here()) return;
			setMessages((held) => confirmVisitor(confirmVisitor(held, id, null), EARLIER + id, null));
			setAwaiting(null);
			setProblem(thrown instanceof ChatProblem ? thrown.message : latest.current.words.failed);
		}).finally(() => {
			if (here()) setSending(false);
		});
	}, [
		setMessages,
		stillHere,
		turn
	]);
	const openNow = useRef(null);
	openNow.current = chat;
	const sendTo = useCallback((one, message, into) => {
		const edit = latest.current.hooks.overrides?.beforeSend;
		if (edit === void 0) {
			if (!message.files?.length && into?.(message.text)) return;
			return deliverTo(one, message);
		}
		const here = stillHere();
		const { writer } = drafts;
		setSending(true);
		(async () => {
			let late = false;
			const next = await guardedAsync("beforeSend", () => inTime("beforeSend", () => edit(message)).catch((thrown) => {
				late = thrown instanceof TooSlow;
				throw thrown;
			}), message, failed);
			if (!here()) return;
			setSending(false);
			if (next === null) return;
			const now = openNow.current;
			if (late || !now?.conversation || now.identifying || now.unsure) {
				drafts.giveBack({
					text: message.text,
					files: message.files ?? []
				}, writer);
				setProblem(latest.current.words.notSent);
				return;
			}
			const edited = heldVars.sendable(now, next);
			if (!edited.files?.length && into?.(edited.text)) return;
			deliverTo(now, edited);
		})();
	}, [
		deliverTo,
		drafts,
		failed,
		heldVars,
		stillHere
	]);
	const sayNow = useRef((_one, _text) => {});
	sayNow.current = (one, text) => sendTo(one, { text });
	const send = useCallback((message, into) => {
		if (chat !== null) sendTo(chat, message, into);
	}, [chat, sendTo]);
	const post = useCallback((message) => {
		if (chat !== null) deliverTo(chat, message);
	}, [chat, deliverTo]);
	const heard = useCallback((message) => {
		setMessages((held) => withMessage(held, message));
		if (chat !== null) turn(chat, message.from === "agent" ? "out" : "in", message.id, message.text);
	}, [
		chat,
		setMessages,
		turn
	]);
	const connectAgain = useCallback(() => setGeneration((was) => was + 1), []);
	const retry = useCallback(() => {
		setProblem(null);
		setDropped(null);
		if (chat?.unsure || chat?.conversation === "") {
			setState("connecting");
			setChecking(true);
			(async () => {
				const here = stillHere();
				const proof = chat.unsure ? await askWho() : null;
				if (!here()) return;
				await (proof ? heldVars.says(chat, proof) : chat.startAgain());
			})().catch(() => void 0).finally(() => setChecking(chat.identifying));
			return;
		}
		if (chat !== null && !chat.lapsed) chat.reopen();
		else connectAgain();
	}, [
		chat,
		connectAgain,
		askWho,
		heldVars,
		stillHere
	]);
	const startAfresh = useCallback(async () => {
		if (chat?.unsure || chat?.identifying) {
			const { conversation } = chat;
			await chat.startAgain().catch(() => void 0);
			if (chat.unsure || chat.conversation !== conversation) return;
		}
		const old = chat ?? place.current?.chat ?? null;
		if (old !== null && !ended) await old.end().catch(() => void 0);
		if (old !== null) keep(old, "");
		else leave();
		place.current = null;
		finished.current = NONE;
		keptWords.forget(scope);
		setMessages(() => NONE);
		setAwaiting(null);
		connectAgain();
	}, [
		chat,
		ended,
		keep,
		leave,
		scope,
		connectAgain,
		setMessages
	]);
	const end = useCallback(async () => {
		try {
			await chat?.end();
		} catch {
			setProblem(latest.current.words.endFailed);
		}
	}, [chat]);
	return {
		chat,
		state: unsure ? "failed" : state,
		messages: unsure || asking ? NONE : messages,
		answering: unsure || asking ? null : answering,
		problem: unsure ? latest.current.words.signInUnknown : problem ?? dropped ?? (state === "failed" ? latest.current.words.failed : null),
		sending,
		awaiting,
		ended: ended && !unsure && !asking,
		ready: !!chat?.conversation && !checking && !unsure,
		unsure,
		person,
		drafts,
		send,
		post,
		heard,
		end,
		startAfresh,
		retry
	};
}
var PHONE = {
	photos: "Photos",
	camera: "Take a photo",
	files: "Files",
	cancel: "Cancel",
	options: "Chat options",
	settings: "Open Settings",
	pickDenied: "This app is not allowed to use that yet. Allow it in Settings.",
	refused: (names) => names.join(", ") + (names.length === 1 ? " was left out: " : " were left out: ") + "this chat does not take that type or size.",
	retry: "Try again",
	unavailable: "This chat is not available right now.",
	shareCamera: "Share the camera",
	stopCamera: "Stop the camera",
	flipCamera: "Switch camera",
	cameraStopped: "The camera stopped when the app was left.",
	cameraFailed: "The camera could not be shared.",
	loudspeaker: "Loudspeaker",
	voiceLeft: "The call ended when the app was left.",
	play: "Play",
	pause: "Pause",
	openFile: (name) => "Open " + name,
	fileGone: "This file is no longer available.",
	voiceMicDenied: "This app is not allowed to use the microphone. Allow it in Settings, or type instead.",
	voiceNotSupported: "Talking does not work on this phone. You can type instead."
};
var phoneWords = (locale) => ({
	...wordsFor(locale),
	...PHONE
});
function FalconChat(props) {
	return jsx(SafeAreaProvider, { children: jsx(Opening, { ...props }) });
}
function Opening(props) {
	const dark = useColorScheme() === "dark";
	const { overrides, locale } = props;
	const track = useRef(overrides?.track);
	track.current = overrides?.track;
	const translate = overrides?.translate;
	const words = useMemo(() => translated(phoneWords(locale), translate === void 0 ? void 0 : { translate }, (failure) => deliver(track.current, failure)), [locale, translate]);
	const reading = useComposition(props);
	const composition = reading.kind === "read" ? reading.composition : null;
	const theme = useMemo(() => chatTheme(composition ?? NOTHING_READ, dark, props.font), [
		composition,
		dark,
		props.font
	]);
	const talks = composition?.entry.hasVoice === true && props.calls !== void 0;
	const makeCall = useRef(props.calls);
	makeCall.current = props.calls;
	const [call, setCall] = useState();
	useEffect(() => {
		if (composition === null) return;
		const made = talks ? makeCall.current?.() ?? null : null;
		setCall(made);
		return () => {
			setCall(void 0);
			made?.close();
		};
	}, [composition, talks]);
	if (composition !== null && call !== void 0) return jsx(Conversation, {
		...props,
		composition,
		call,
		theme,
		words
	}, [
		props.baseUrl,
		props.agent,
		props.person ?? ""
	].join("|"));
	return jsxs(View, {
		style: [styles.middle, { backgroundColor: theme.color.window }],
		children: [reading.kind === "unavailable" ? jsx(Said, {
			text: words.unavailable,
			action: words.retry,
			theme,
			onPress: reading.retry
		}) : jsx(ActivityIndicator, { color: theme.color.quiet }), props.onClose === void 0 ? null : jsx(Pressable, {
			accessibilityRole: "button",
			hitSlop: 12,
			onPress: props.onClose,
			children: jsx(Text, {
				style: { color: theme.color.quiet },
				children: words.closeWindow
			})
		})]
	});
}
var HOST = {
	storage: preferences,
	noticeShown: (drawn, _notice) => new Promise((resolve, reject) => {
		const look = (left) => requestAnimationFrame(() => {
			const view = drawn.current;
			if (AppState.currentState !== "active") return reject();
			if (view === null) return left > 0 ? look(left - 1) : reject();
			view.measureInWindow((_x, _y, width, height) => {
				if (width > 0 && height > 0) resolve();
				else if (left > 0) look(left - 1);
				else reject();
			});
		});
		look(10);
	})
};
function Conversation({ composition, call, theme, words, onClose, keyboardOffset = 0, vars, onVarsProblem, onReady, onEvent, overrides, ...address }) {
	const { entry, webChat, skin } = composition;
	const insets = useSafeAreaInsets();
	const typing = useKeyboardShown();
	const dropCall = useRef(() => void 0);
	const open = useChat(address, composition, words, call, useCallback(() => dropCall.current(), []), {
		...vars === void 0 ? {} : { vars },
		...onVarsProblem === void 0 ? {} : { onVarsProblem },
		...onReady === void 0 ? {} : { onReady },
		...onEvent === void 0 ? {} : { onEvent },
		...overrides === void 0 ? {} : { overrides }
	});
	const { chat, messages, heard, send, post, ended } = open;
	const [ending, setEnding] = useState(false);
	const onTurn = useCallback((turn) => heard({
		id: turn.id,
		from: turn.from === "agent" ? "agent" : "visitor",
		text: turn.text,
		done: true
	}), [heard]);
	const leftBefore = useRef(0);
	const voice = useVoice({
		host: HOST,
		agent: address.agent,
		chat: open.state === "failed" ? null : chat,
		words,
		choices: entry.voices ?? [],
		defaultVoice: entry.defaultVoice,
		onTurn,
		onReturned: (text) => post({ text }),
		beforeStart: () => {
			leftBefore.current = call?.left ?? 0;
		},
		start: { recordingNoticeAvailable: entry.recordingNoticeAvailable === true }
	});
	dropCall.current = voice.drop;
	const portrait = windowPortrait(open.answering, composition.portrait, address.baseUrl);
	const title = webChat?.title || skin.header.title;
	const inCall = call !== null && !ended && voice.phase !== "idle";
	const last = messages[messages.length - 1];
	const busy = open.sending || ending || !open.ready;
	const suggestions = inCall || busy ? [] : last === void 0 ? entry.suggestedQuestions : last.from === "agent" && last.done ? last.quickReplies ?? [] : [];
	const uploadEntry = useMemo(() => uploadEntryFor(entry, webChat), [entry, webChat]);
	const liveCall = useRef(null);
	liveCall.current = inCall ? voice.type : null;
	const say = (text, files) => {
		send({
			text,
			...files.length === 0 ? {} : { files }
		}, (typed) => liveCall.current?.(typed) ?? false);
	};
	const stopCall = useRef(voice.stop);
	stopCall.current = voice.stop;
	const startAfresh = () => {
		stopCall.current();
		setEnding(true);
		open.startAfresh().finally(() => setEnding(false));
	};
	const end = () => {
		stopCall.current();
		setEnding(true);
		open.end().finally(() => setEnding(false));
	};
	useEffect(() => {
		if (ended) stopCall.current();
	}, [ended]);
	const ask = (question, means, yes, act) => Alert.alert(question, means, [{
		text: words.keepChatting,
		style: "cancel"
	}, {
		text: yes,
		style: "destructive",
		onPress: act
	}]);
	const options = () => Alert.alert(title, void 0, [
		{
			text: words.newChat,
			onPress: () => messages.length === 0 || ended ? startAfresh() : ask(words.newChatQuestion, words.newChatMeans, words.newChatConfirm, startAfresh)
		},
		...ended || !open.ready || messages.length === 0 && !inCall ? [] : [{
			text: words.endChat,
			style: "destructive",
			onPress: () => ask(words.endChatQuestion, inCall ? words.endChatCall : words.endChatMeans, words.endChat, end)
		}],
		{
			text: words.cancel,
			style: "cancel"
		}
	]);
	return jsxs(KeyboardAvoidingView, {
		behavior: "padding",
		keyboardVerticalOffset: keyboardOffset,
		style: [styles.window, { backgroundColor: theme.color.window }],
		children: [
			jsx(Header, {
				theme,
				words,
				title: portrait?.name ?? title,
				subtitle: webChat?.subtitle ?? "",
				portrait: skin.header.show_avatar ? portrait : null,
				initial: skin.header.show_avatar ? portraitInitial(portrait, title) : "",
				top: insets.top,
				onOptions: options,
				...onClose === void 0 ? {} : { onClose: () => {
					stopCall.current();
					onClose();
				} }
			}),
			voice.recordingNotice === void 0 || !inCall ? null : jsx(View, {
				ref: voice.noticeRef,
				accessibilityRole: "alert",
				collapsable: false,
				style: [styles.notice, { backgroundColor: theme.color.mark }],
				children: jsx(Text, {
					style: { color: theme.color.onMark },
					children: voice.recordingNotice
				})
			}),
			jsx(View, {
				style: styles.body,
				children: inCall ? jsx(CallScreen, {
					voice,
					call,
					theme,
					words,
					portrait,
					title,
					said: last ?? null
				}) : jsx(Transcript, {
					messages,
					greeting: entry.greeting,
					title: portrait?.name ?? title,
					portrait,
					showAvatar: skin.header.show_avatar,
					theme,
					words,
					waitingLines: webChat?.waitingMessages ?? NO_LINES,
					waitingFor: open.awaiting,
					allowDownloads: webChat?.allowDownloads ?? true,
					quiet: inCall
				})
			}),
			voice.problem === null || ended ? null : jsx(Said, {
				text: (call?.left ?? 0) > leftBefore.current ? words.voiceLeft : voice.problem,
				theme,
				...voice.problem === words.voiceMicDenied ? {
					action: words.settings,
					onPress: () => void Linking.openSettings()
				} : {}
			}),
			open.problem === null || ended ? null : jsx(Said, {
				text: open.problem,
				theme,
				...open.state === "failed" ? {
					action: open.unsure ? words.newChat : words.retry,
					onPress: open.retry
				} : {}
			}),
			ended ? jsx(View, {
				style: { paddingBottom: skin.powered_by_falcon ? 0 : insets.bottom },
				children: jsx(Said, {
					text: words.chatEnded,
					action: words.newChat,
					theme,
					onPress: startAfresh
				})
			}) : jsx(Composer, {
				drafts: open.drafts,
				hidden: open.unsure,
				theme,
				words,
				placeholder: webChat?.placeholder || words.placeholder,
				uploadEntry,
				busy,
				suggestions,
				suggestionTurn: last?.id ?? "start",
				onSend: say,
				onSuggestion: (text) => {
					const choice = last?.choices?.find((one) => one.label === text)?.id;
					if (choice === void 0) say(text, []);
					else send({
						text,
						choiceId: choice
					});
				},
				bottom: typing || skin.powered_by_falcon ? 0 : insets.bottom,
				children: inCall ? jsx(CallControls, {
					voice,
					theme,
					words
				}) : call === null ? null : jsx(Tool, {
					icon: "mic",
					label: words.startVoice,
					disabled: !open.ready || ending || open.state === "failed",
					theme,
					onPress: () => {
						Keyboard.dismiss();
						voice.press();
					}
				})
			}, open.person),
			skin.powered_by_falcon && !typing ? jsx(Text, {
				style: [styles.powered, {
					color: theme.color.quiet,
					paddingBottom: insets.bottom + 4
				}],
				children: words.poweredBy
			}) : null
		]
	});
}
var NO_LINES = [];
function useKeyboardShown() {
	const [shown, setShown] = useState(false);
	useEffect(() => {
		const up = Keyboard.addListener("keyboardDidShow", () => setShown(true));
		const down = Keyboard.addListener("keyboardDidHide", () => setShown(false));
		return () => {
			up.remove();
			down.remove();
		};
	}, []);
	return shown;
}
function Header({ theme, words, title, subtitle, portrait, initial, top, onOptions, onClose }) {
	const [failed, setFailed] = useState(null);
	const plain = theme.header === "plain";
	const ink = plain ? theme.color.text : theme.color.onPrimary;
	const src = portrait?.src ?? null;
	const tools = {
		...theme,
		color: {
			...theme.color,
			text: ink
		}
	};
	return jsxs(View, {
		style: [
			styles.header,
			{
				paddingTop: top + 8,
				borderBottomColor: theme.color.line
			},
			plain ? {
				backgroundColor: theme.color.window,
				borderBottomWidth: StyleSheet.hairlineWidth
			} : theme.header === "gradient" ? filled(theme, theme.color.primary) : { backgroundColor: theme.color.primary }
		],
		children: [
			initial === "" && src === null ? null : jsx(View, {
				style: [styles.mark, { backgroundColor: theme.color.mark }],
				children: src !== null && src !== failed ? jsx(Image, {
					source: { uri: src },
					onError: () => setFailed(src),
					style: styles.face
				}) : jsx(Text, {
					style: [styles.initial, { color: theme.color.onMark }],
					children: initial
				})
			}),
			jsxs(View, {
				style: styles.titles,
				children: [jsx(Text, {
					accessibilityRole: "header",
					numberOfLines: 1,
					style: [styles.title, {
						color: ink,
						fontFamily: theme.font
					}],
					children: title
				}), subtitle === "" ? null : jsx(Text, {
					numberOfLines: 1,
					style: [styles.subtitle, { color: ink }],
					children: subtitle
				})]
			}),
			jsx(Tool, {
				icon: "more",
				label: words.options,
				theme: tools,
				onPress: onOptions
			}),
			onClose === void 0 ? null : jsx(Tool, {
				icon: "cross",
				label: words.closeWindow,
				theme: tools,
				onPress: onClose
			})
		]
	});
}
function Said({ text, action, theme, onPress }) {
	return jsxs(View, {
		style: styles.said,
		accessibilityLiveRegion: "polite",
		children: [jsx(Text, {
			style: [styles.saidText, { color: theme.color.text }],
			children: text
		}), action === void 0 ? null : jsx(Pressable, {
			accessibilityRole: "button",
			hitSlop: 10,
			onPress,
			children: jsx(Text, {
				style: [styles.action, { color: theme.color.action }],
				children: action
			})
		})]
	});
}
var styles = StyleSheet.create({
	window: { flex: 1 },
	middle: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 20,
		padding: 24
	},
	body: { flex: 1 },
	header: {
		minHeight: 56,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingHorizontal: 12,
		paddingBottom: 8
	},
	mark: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden"
	},
	face: {
		width: 36,
		height: 36
	},
	initial: {
		fontSize: 16,
		fontWeight: "600"
	},
	titles: { flex: 1 },
	title: {
		fontSize: 17,
		fontWeight: "600"
	},
	subtitle: {
		fontSize: 13,
		opacity: .8
	},
	powered: {
		fontSize: 11,
		textAlign: "center"
	},
	notice: {
		paddingHorizontal: 16,
		paddingVertical: 10
	},
	said: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		paddingHorizontal: 16,
		paddingVertical: 10
	},
	saidText: {
		flexShrink: 1,
		fontSize: 14
	},
	action: {
		fontSize: 15,
		fontWeight: "600"
	}
});
async function forgetChat(scope) {
	keptWords.forget(scope);
	await secureChatStore.forget(scope);
}
export { FalconChat, connectNative, forgetChat, pickFiles, secureChatStore };
