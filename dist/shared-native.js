import { AppState } from "react-native";
import { fetch } from "expo/fetch";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as Documents from "expo-document-picker";
import * as Images from "expo-image-picker";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { fromByteArray } from "base64-js";
import { a as connect } from "./shared-src.js";
function apiFetch(base, site, dev, request) {
	const api = new URL(base);
	const origin = new URL(site);
	if (origin.origin !== site || !(origin.protocol === "https:" || dev && origin.protocol === "http:" && origin.hostname === "localhost")) throw Error("Use a bare HTTPS origin for site.");
	if (api.username || api.password || api.search || api.hash || !(api.protocol === "https:" || dev && api.protocol === "http:" && [
		"localhost",
		"127.0.0.1",
		"10.0.2.2"
	].includes(api.hostname))) throw Error("Use an HTTPS chat API.");
	return async (input, init) => {
		if (typeof input !== "string") throw Error("Expected an API URL");
		const url = new URL(input);
		if (url.origin !== api.origin || url.username || url.password) throw Error("Unexpected chat host");
		const headers = new Headers(init?.headers);
		headers.delete("cookie");
		headers.set("Origin", site);
		return request(url.href, {
			...init,
			headers,
			credentials: "omit",
			redirect: "error"
		});
	};
}
async function* readStream(response) {
	const reader = response.body.getReader();
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) return;
			yield value;
		}
	} finally {
		await reader.cancel().catch(() => {});
		reader.releaseLock();
	}
}
function storeFor(hash, storage) {
	const key = async ({ baseUrl, agent, person }) => "chat." + await hash(JSON.stringify([
		baseUrl,
		agent,
		person
	]));
	return {
		async load(scope) {
			try {
				const raw = await storage.getItemAsync(await key(scope));
				if (!raw) return null;
				const value = JSON.parse(raw);
				if ([
					value.visitorId,
					value.visitorToken,
					value.resume
				].every((v) => typeof v === "string") && Number.isFinite(value.usedAt)) return value;
			} catch {}
			return null;
		},
		async save(scope, kept) {
			await storage.setItemAsync(await key(scope), JSON.stringify(kept));
		},
		async forget(scope) {
			await storage.deleteItemAsync(await key(scope));
		}
	};
}
async function select(assets, limits, io) {
	const files = [], names = [];
	const allowed = new Set(limits.accept.split(",").map((t) => t.trim()));
	for (const asset of assets) {
		let { type, name, size, uri } = asset;
		const heic = /^image\/hei[cf]$/i.test(type) || /\.hei[cf]$/i.test(name);
		if (heic) type = "image/jpeg";
		const max = type.startsWith("audio/") ? Math.min(limits.maxBytes, limits.audioMaxBytes) : limits.maxBytes;
		if (files.length >= limits.max || !type || !allowed.has(type) || !(size > 0 && size <= max)) {
			names.push(name);
			continue;
		}
		if (heic) try {
			({uri, size} = await io.jpeg(uri));
			if (!(size > 0 && size <= max)) throw Error();
			name = name.replace(/\.hei[cf]$/i, "") + ".jpg";
		} catch {
			names.push(name);
			continue;
		}
		files.push({
			uri,
			name,
			type,
			size,
			async arrayBuffer() {
				const bytes = await io.read(uri);
				if (bytes.byteLength !== size) throw Error("File changed before sending.");
				return bytes;
			}
		});
	}
	return names.length ? {
		kind: "refused",
		files,
		names
	} : {
		kind: "picked",
		files
	};
}
var chatFetch = (baseUrl, site) => apiFetch(baseUrl, site, __DEV__, fetch);
var connectNative = async ({ call, site, ...options }) => connect({
	...options,
	baseUrl: options.baseUrl.replace(/\/$/, ""),
	fetcher: chatFetch(options.baseUrl, site),
	withCredentials: false,
	openStream: void 0,
	readStream,
	randomUUID,
	encodeBase64: fromByteArray,
	get voicePlatform() {
		return call?.platform;
	},
	watchForeground(change) {
		const report = (state) => change(state === "active");
		const listener = AppState.addEventListener("change", report);
		if (AppState.currentState) report(AppState.currentState);
		return () => listener.remove();
	}
});
var secureChatStore = storeFor((text) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text), SecureStore);
var pickFiles = async (from, limits) => {
	const settings = {
		allowsMultipleSelection: limits.max > 1,
		selectionLimit: limits.max,
		mediaTypes: ["images"]
	};
	if (from === "camera" && !(await Images.requestCameraPermissionsAsync()).granted) return { kind: "denied" };
	if (from === "photos" && !(await Images.requestMediaLibraryPermissionsAsync()).granted) return { kind: "denied" };
	const result = from === "files" ? await Documents.getDocumentAsync({
		multiple: limits.max > 1,
		copyToCacheDirectory: true,
		type: [
			"image/*",
			"application/pdf",
			"audio/*"
		]
	}) : from === "camera" ? await Images.launchCameraAsync({ mediaTypes: ["images"] }) : await Images.launchImageLibraryAsync(settings);
	if (result.canceled) return { kind: "cancelled" };
	return select(result.assets.map((asset) => {
		const file = new File(asset.uri);
		return {
			uri: asset.uri,
			name: "name" in asset ? asset.name : asset.fileName ?? file.name,
			size: file.size,
			type: (asset.mimeType || file.type).toLowerCase()
		};
	}), limits, {
		async jpeg(uri) {
			const context = ImageManipulator.manipulate(uri);
			const rendered = await context.renderAsync().finally(() => context.release());
			try {
				const jpeg = await rendered.saveAsync({
					format: SaveFormat.JPEG,
					compress: .85
				});
				return {
					uri: jpeg.uri,
					size: new File(jpeg.uri).size
				};
			} finally {
				rendered.release();
			}
		},
		read: (uri) => new File(uri).arrayBuffer()
	});
};
export { secureChatStore as i, connectNative as n, pickFiles as r, chatFetch as t };
