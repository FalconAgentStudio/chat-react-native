// The Expo config plugin: every native setting the chat needs, applied at
// prebuild. Published as `app.plugin.js`. What the app already says wins, and
// nothing here names the product, because people read these questions.
const { AndroidConfig, createRunOncePlugin } = require("expo/config-plugins");
const pkg = require("./package.json");

// All three on iOS even without calls: the picture and sound libraries refer
// to the microphone, and the App Store asks for a reason wherever one does.
const QUESTIONS = {
  NSCameraUsageDescription: [
    "cameraPermission",
    "Share pictures or live video in chat.",
  ],
  NSMicrophoneUsageDescription: [
    "microphonePermission",
    "Speak during a chat call.",
  ],
  NSPhotoLibraryUsageDescription: [
    "photosPermission",
    "Choose pictures to share in chat.",
  ],
};
const CALL_PERMISSIONS = [
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.BLUETOOTH_CONNECT",
  "android.permission.CAMERA",
  "android.permission.MODIFY_AUDIO_SETTINGS",
  "android.permission.RECORD_AUDIO",
];
const OPTIONS = [
  "calls",
  ...Object.values(QUESTIONS).map(([option]) => option),
];

function check(options) {
  for (const [name, value] of Object.entries(options)) {
    if (!OPTIONS.includes(name))
      throw new Error(
        `${pkg.name}: unknown plugin option "${name}". Use ${OPTIONS.join(", ")}.`,
      );
    if (
      name === "calls"
        ? typeof value !== "boolean"
        : typeof value !== "string" || !value.trim()
    )
      throw new Error(
        `${pkg.name}: "${name}" must be ${name === "calls" ? "true or false" : "a sentence"}.`,
      );
  }
}

/** Another library's plugin, as the app would have installed it. An app that
 * lists the library itself has chosen its settings, so those stand, whichever
 * entry comes first. */
function applyOther(config, name, options) {
  const listed = (config.plugins ?? []).some(
    (entry) => (Array.isArray(entry) ? entry[0] : entry) === name,
  );
  return listed ? config : pluginOf(name)(config, options);
}

function pluginOf(name) {
  let found;
  try {
    found = require(`${name}/app.plugin.js`);
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") throw error;
    throw new Error(
      `${pkg.name}: install ${name} first (npx expo install ${name}).`,
    );
  }
  return found.default ?? found;
}

// Set on the config itself: Expo's own libraries fill in their wording later,
// and leave alone what is already there.
const withQuestions = (config, options) => ({
  ...config,
  ios: {
    ...config.ios,
    infoPlist: {
      ...config.ios?.infoPlist,
      ...Object.fromEntries(
        Object.entries(QUESTIONS).map(([key, [option, otherwise]]) => [
          key,
          options[option] ?? config.ios?.infoPlist?.[key] ?? otherwise,
        ]),
      ),
    },
  },
});

const withCalls = (config) =>
  AndroidConfig.Permissions.withPermissions(
    // No sound in the background and no media decoder: a call needs neither.
    applyOther(config, "react-native-audio-api", {
      iosBackgroundMode: false,
      androidForegroundService: false,
      androidPermissions: [],
      enableFFmpeg: false,
    }),
    CALL_PERMISSIONS,
  );

const withChat = (config, given) => {
  const options = given ?? {};
  check(options);
  const stored = applyOther(config, "expo-secure-store");
  const asked = withQuestions(stored, options);
  return options.calls === true ? withCalls(asked) : asked;
};

module.exports = createRunOncePlugin(withChat, pkg.name, pkg.version);
module.exports.withChat = withChat;
