import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { AppState, Platform } from "react-native";
import { AudioContext, AudioManager, AudioRecorder } from "react-native-audio-api";
import { h as frameWithinBounds, l as VoiceProblem, m as fitWithin, p as floatLevel } from "./shared-src.js";
import { createElement, useSyncExternalStore } from "react";
import { Camera, CameraView } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { RTCPeerConnection, RTCView, mediaDevices } from "react-native-webrtc";
function release(stream) {
	if (!stream) return;
	for (const track of stream.getTracks()) track.stop();
	stream.release();
}
function peerFactory(relinquish, stopCamera, registerStop, registerHush, hushed) {
	return (failed, googleEvent, onTracks, videoAllowed = !googleEvent) => {
		const pc = new RTCPeerConnection();
		let stream, remote;
		let sender;
		let closed = false, inputStopped = false, muted = false, quiet = false;
		let channel;
		let opened, unblock;
		const fail = () => {
			if (!closed) failed();
		};
		pc.onconnectionstatechange = () => {
			if (pc.connectionState === "failed") fail();
		};
		pc.addEventListener("track", ({ track }) => {
			if (closed || !stream || !track || track.kind !== "audio") return;
			remote = track;
			track.enabled = !quiet;
			try {
				onTracks?.({
					local: stream.getAudioTracks()[0],
					remote: track
				});
			} catch {
				fail();
			}
		});
		let acquiring;
		const stopInput = () => {
			inputStopped = true;
			const local = stream;
			stream = void 0;
			release(local);
			return acquiring;
		};
		registerStop(stopInput);
		const setMic = () => {
			const mic = stream?.getAudioTracks()[0];
			if (mic) mic.enabled = !muted && !hushed();
		};
		registerHush(setMic);
		const close = () => {
			if (closed) return;
			closed = true;
			unblock?.();
			stopCamera();
			try {
				onTracks?.(null);
			} catch {}
			stopInput();
			pc.close();
		};
		return {
			async offer() {
				try {
					await relinquish();
					if (closed || inputStopped) throw Error("Call closed");
					acquiring = mediaDevices.getUserMedia({
						audio: true,
						video: false
					}).then((local) => {
						if (closed || inputStopped) release(local);
						else stream = local;
					});
					await acquiring;
					const local = stream;
					if (!local) throw Error("Call closed");
					const mic = local.getAudioTracks()[0];
					setMic();
					mic.onended = fail;
					pc.addTrack(mic, local);
					if (videoAllowed) sender = pc.addTransceiver("video", { direction: "sendonly" }).sender;
					const events = channel = pc.createDataChannel(googleEvent ? "events" : "oai-events");
					if (googleEvent) opened = new Promise((resolve) => {
						unblock = resolve;
						events.binaryType = "arraybuffer";
						events.onopen = () => resolve();
						events.onclose = events.onerror = () => {
							resolve();
							fail();
						};
						events.addEventListener("message", ({ data }) => {
							if (closed) return;
							if (typeof data === "string") googleEvent(data);
							else if (data instanceof ArrayBuffer) googleEvent(new TextDecoder().decode(data));
							else fail();
						});
					});
					const offer = await pc.createOffer();
					await pc.setLocalDescription(offer);
					return googleEvent && pc.localDescription?.sdp || offer.sdp;
				} catch (e) {
					close();
					throw e;
				}
			},
			async answer(sdp) {
				await pc.setRemoteDescription({
					type: "answer",
					sdp
				});
				await opened;
			},
			...googleEvent && { sendEvent: (json) => channel.send(json) },
			async replace(track) {
				if (!sender) {
					if (track !== null) throw Error("Video disabled");
					return;
				}
				await sender.replaceTrack(track);
				if (sender.track !== track) throw Error("Camera unavailable");
			},
			mute(value) {
				muted = value;
				setMic();
			},
			muteAudio(value) {
				quiet = value;
				if (remote) remote.enabled = !value;
			},
			close
		};
	};
}
var BACK_MS = 2e3;
var active = () => AppState.currentState === "active" ? Promise.resolve(true) : new Promise((resolve) => {
	const done = (back) => {
		clearTimeout(late);
		listener.remove();
		resolve(back);
	};
	const listener = AppState.addEventListener("change", (state) => {
		if (state === "active") done(true);
	});
	const late = setTimeout(() => done(false), BACK_MS);
});
function cameraForCall(answered) {
	const listeners = new Set();
	const subscribe = (fn) => {
		listeners.add(fn);
		return () => {
			listeners.delete(fn);
		};
	};
	const update = () => listeners.forEach((fn) => fn());
	let current, stream, view = null;
	let ready = false, front = true, ended = () => {}, asking = false, generation = 0;
	const snapshot = () => current;
	const facing = () => front;
	const Preview = ({ style }) => {
		const capture = useSyncExternalStore(subscribe, snapshot);
		const mirror = useSyncExternalStore(subscribe, facing);
		if (!capture) return null;
		if (stream) return createElement(RTCView, {
			style,
			mirror,
			streamURL: stream.toURL(),
			objectFit: "cover"
		});
		return createElement(CameraView, {
			key: Platform.OS === "ios" && !mirror ? "back" : "camera",
			style,
			facing: mirror ? "front" : "back",
			mute: true,
			ref: (node) => {
				view = node;
			},
			onCameraReady: () => {
				ready = true;
			},
			onMountError: () => ended()
		});
	};
	const stop = () => {
		generation++;
		current = void 0;
		ready = false;
		view = null;
		ended = () => {};
		release(stream);
		stream = void 0;
		update();
	};
	const platform = (rtc, check) => ({
		lifecycle: { onBackground(listener) {
			const handle = AppState.addEventListener("change", (state) => {
				if (state !== "active") {
					if (state === "background" && !asking) generation++;
					listener();
				}
			});
			return () => handle.remove();
		} },
		camera: { async open() {
			check();
			const mine = ++generation;
			asking = true;
			try {
				const { granted } = await Camera.requestCameraPermissionsAsync();
				const back = await active();
				if (!granted) throw Object.assign(Error("Camera permission denied"), { name: "NotAllowedError" });
				if (!back || mine !== generation) throw Error("Camera closed");
			} finally {
				asking = false;
				answered();
			}
			const local = rtc() ? await mediaDevices.getUserMedia({
				audio: false,
				video: { facingMode: front ? "user" : "environment" }
			}) : void 0;
			if (mine !== generation || AppState.currentState !== "active") {
				release(local);
				throw Error("Camera closed");
			}
			const track = local?.getVideoTracks()[0];
			if (local && !track) {
				release(local);
				throw Error("Camera unavailable");
			}
			stream = local;
			const capture = {
				track,
				stop() {
					if (current === capture) stop();
				},
				onEnded(fn) {
					ended = fn;
					if (track) track.onended = fn;
				}
			};
			current = capture;
			update();
			return capture;
		} },
		encoder: { async jpeg(capture, bounds) {
			if (!ready || !view || current !== capture) return null;
			const side = front;
			const image = await view.takePictureAsync({
				pictureRef: true,
				shutterSound: false
			}).catch((problem) => {
				if (side !== front || current !== capture) return null;
				throw problem;
			});
			if (!image) return null;
			try {
				for (const scale of [
					1,
					.65,
					.4,
					.25
				]) {
					if (current !== capture) return null;
					const size = fitWithin(image.width, image.height, bounds.maxSide * scale);
					const context = ImageManipulator.manipulate(image);
					try {
						const frame = await context.resize(size).renderAsync();
						try {
							const result = await frame.saveAsync({
								format: SaveFormat.JPEG,
								compress: .6,
								base64: true
							});
							new File(result.uri).delete();
							const url = "data:image/jpeg;base64," + (result.base64 ?? "");
							if (frameWithinBounds(url, bounds)) return current === capture ? url : null;
						} finally {
							frame.release();
						}
					} finally {
						context.release();
					}
				}
				throw Error("Frame too large");
			} finally {
				image.release();
			}
		} }
	});
	let canFlip = false;
	mediaDevices.enumerateDevices().then((devices) => {
		canFlip = Array.isArray(devices) && devices.filter((d) => d.kind === "videoinput").length > 1;
	}).catch(() => {});
	const flip = async () => {
		const track = stream?.getVideoTracks()[0];
		if (track) await track.applyConstraints({ facingMode: front ? "environment" : "user" });
		else ready = false;
		front = !front;
		update();
	};
	return {
		platform,
		Preview,
		stop,
		get asking() {
			return asking;
		},
		get flip() {
			return canFlip ? flip : void 0;
		}
	};
}
var rate = 24e3;
var AWAKE = "chat-call";
var owner;
var releasing = Promise.resolve();
function route(loud) {
	AudioManager.setSystemOptions({
		ios: {
			category: "playAndRecord",
			mode: "voiceChat",
			options: loud ? ["allowBluetoothHFP", "defaultToSpeaker"] : ["allowBluetoothHFP"]
		},
		android: Number(Platform.Version) >= 31 ? {
			mode: "inCommunication",
			communicationDevice: loud ? "speaker" : "systemDefault"
		} : {}
	});
	if (Platform.OS === "android" && Number(Platform.Version) >= 31) AudioManager.setCommunicationDevice(loud ? "speaker" : "systemDefault").catch(() => {});
}
var OWN_OUTPUT = /speaker$|receiver|earpiece|^other(?! \(23\))/i;
async function headsetConnected() {
	try {
		const { availableOutputs } = await AudioManager.getDevicesInfo();
		return availableOutputs.some(({ category }) => /bluetooth/i.test(category) || !OWN_OUTPUT.test(category));
	} catch {
		return true;
	}
}
function playback(fail) {
	let context;
	let queue;
	let analyser;
	const samples = new Float32Array(256);
	let closed = false;
	let closing;
	const close = () => closing ??= shutdown();
	async function shutdown() {
		closed = true;
		if (!context) return;
		const old = context;
		const source = queue;
		context = queue = analyser = void 0;
		try {
			source?.stop();
		} finally {
			await old.close();
		}
	}
	return {
		speaker: {
			play(bytes) {
				if (closed || !bytes.length || bytes.length % 2) return;
				try {
					if (!context) {
						context = new AudioContext({
							sampleRate: rate,
							androidOutputProfile: "voiceCommunication"
						});
						context.onerror = fail;
						queue = context.createBufferQueueSource();
						analyser = context.createAnalyser();
						analyser.fftSize = samples.length;
						queue.connect(analyser);
						analyser.connect(context.destination);
						queue.start();
					}
					const buffer = context.createBuffer(1, bytes.length / 2, rate);
					const pcm = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
					const channel = buffer.getChannelData(0);
					for (let i = 0; i < channel.length; i++) channel[i] = pcm.getInt16(i * 2, true) / 32768;
					queue.enqueueBuffer(buffer);
				} catch {
					fail();
				}
			},
			flush() {
				queue?.clearBuffers();
			},
			level() {
				if (!analyser) return 0;
				analyser.getFloatTimeDomainData(samples);
				return floatLevel(samples);
			},
			close() {
				close().catch(() => {});
			}
		},
		close
	};
}
var createNativeCall = () => {
	const camera = cameraForCall(() => active$1?.look());
	let loud = true, left = 0, disposed = false;
	const watching = new Set();
	const setLoud = (value) => {
		if (loud !== value) {
			loud = value;
			watching.forEach((tell) => tell());
		}
		return value;
	};
	let active$1;
	function session() {
		let stopped = false, rtc = false;
		let peer, socket;
		let recorder;
		let frame;
		let subscription;
		let routeChange;
		let leaving;
		let hushed = false;
		let hush = () => {};
		let stopInput;
		let pending = Promise.resolve();
		let draining;
		const output = playback(interrupt);
		async function drain() {
			await pending.catch(() => {});
			const input = recorder;
			recorder = void 0;
			input?.clearOnAudioReady();
			input?.clearOnError();
			const [result] = await Promise.all([input?.stop(), output.close()]);
			if (result?.status === "error") throw new VoiceProblem("no_microphone");
		}
		function stop() {
			if (stopped) return;
			stopped = true;
			frame = void 0;
			const acquiring = stopInput?.();
			camera.stop();
			subscription?.remove();
			routeChange?.remove();
			if (leaving) deactivateKeepAwake(AWAKE).catch(() => {});
			leaving?.remove();
			if (subscription) AudioManager.observeAudioInterruptions(false);
			if (owner === handle) {
				owner = void 0;
				if (subscription) releasing = Promise.allSettled([draining ??= drain(), acquiring]).then(() => AudioManager.setAudioSessionActivity(false)).catch(() => {});
			}
		}
		function interrupt() {
			stop();
			peer?.close();
			socket?.close();
		}
		function look(state = AppState.currentState) {
			if (stopped || !leaving) return;
			const away = state === "background";
			if (away && !(camera.asking && Platform.OS === "android")) {
				left++;
				return interrupt();
			}
			if (hushed === away) return;
			hushed = away;
			hush();
		}
		function watchLeaving() {
			leaving = AppState.addEventListener("change", look);
			activateKeepAwakeAsync(AWAKE).catch(() => {});
			look();
		}
		const check = () => {
			if (stopped || disposed) throw new VoiceProblem("not_available");
		};
		const createPeer = peerFactory(async () => {
			await (draining ??= drain());
			check();
		}, () => {
			if (!stopped) camera.stop();
		}, (fn) => {
			stopInput = fn;
		}, (fn) => {
			hush = fn;
		}, () => hushed);
		const handle = {
			stop,
			interrupt,
			look: () => look(),
			speaker: output.speaker,
			socket(url, protocols) {
				check();
				return socket = new WebSocket(url, protocols);
			},
			async start() {
				owner = handle;
				await releasing;
				check();
				if (await AudioManager.requestRecordingPermissions() !== "Granted") throw new VoiceProblem("microphone_denied");
				check();
				await active();
				check();
				watchLeaving();
				check();
				let headset = await headsetConnected();
				setLoud(!headset);
				check();
				route(loud);
				subscription = AudioManager.addSystemEventListener("interruption", (e) => {
					if (e.type === "began") interrupt();
				});
				routeChange = AudioManager.addSystemEventListener("routeChange", (e) => {
					if (stopped) return;
					if (e.reason !== "NewDeviceAvailable" && e.reason !== "OldDeviceUnavailable") return;
					headsetConnected().then((now) => {
						if (stopped || now === headset) return;
						headset = now;
						route(setLoud(false));
					});
				});
				AudioManager.observeAudioInterruptions(true);
				await (pending = AudioManager.setAudioSessionActivity(true));
				check();
				recorder = new AudioRecorder({
					iosVoiceProcessing: true,
					androidInputPreset: "voiceCommunication"
				});
				recorder.onError(interrupt);
				if (recorder.onAudioReady({
					channelCount: 1,
					sampleRate: rate,
					bufferLength: 480
				}, ({ buffer, numFrames }) => {
					if (!frame || rtc || stopped || hushed) return;
					const data = buffer.getChannelData(0);
					const step = buffer.sampleRate / rate;
					const pcm = new Int16Array(Math.round(numFrames / step));
					for (let i = 0; i < pcm.length; i++) {
						const sample = Math.min(1, Math.max(-1, data[Math.floor(i * step)]));
						pcm[i] = sample * (sample < 0 ? 32768 : 32767);
					}
					frame(pcm);
				}).status === "error" || (await (pending = recorder.start())).status === "error") throw new VoiceProblem("no_microphone");
				check();
				return {
					stop,
					onFrame(fn) {
						frame = fn;
					},
					video: {
						...camera.platform(() => rtc, check),
						googleWebRTC: true,
						peer(...args) {
							check();
							rtc = true;
							return peer = createPeer(...args);
						}
					}
				};
			}
		};
		return handle;
	}
	return {
		Preview: camera.Preview,
		get flip() {
			return camera.flip;
		},
		get loud() {
			return loud;
		},
		get left() {
			return left;
		},
		onLoud(listener) {
			watching.add(listener);
			return () => watching.delete(listener);
		},
		loudspeaker(value) {
			const again = value === loud;
			setLoud(value);
			if (!active$1 || owner !== active$1) return;
			if (again && Platform.OS === "ios") route(!value);
			route(value);
		},
		close() {
			disposed = true;
			active$1?.interrupt();
		},
		get platform() {
			let attempt = active$1;
			const acquired = () => {
				if (!attempt) throw new VoiceProblem("not_available");
				return attempt;
			};
			return {
				media: {
					async microphone() {
						if (disposed || owner) throw new VoiceProblem("not_available");
						const next = attempt = active$1 = session();
						try {
							return await next.start();
						} catch (e) {
							next.stop();
							throw e;
						}
					},
					speaker: () => acquired().speaker
				},
				openSocket: (url) => acquired().socket(url),
				openMqttSocket: (url, protocols) => acquired().socket(url, protocols)
			};
		}
	};
};
export { createNativeCall };
