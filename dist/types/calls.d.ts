/**
 * Voice calls and the camera, apart from the rest: only this entry loads
 * `react-native-webrtc`, `react-native-audio-api` and `expo-camera`, so a
 * text-only app needs none of them.
 */
export { createNativeCall } from "./native/call.js";
