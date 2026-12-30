# Chat for React Native

Your agent's chat inside your own iPhone and Android app: text, pictures and
files, and, if you want them, voice calls and the camera. It is the same chat as
on your website, with the same key, look and history rules.

## What you need

- Expo SDK 58 with a development build. Expo Go will not do, because the chat uses
  native libraries. Apps without Expo have not been tried.
- React Native 0.88.2 or later, below 0.90. Expo 58 installs 0.88.2.
- A published web chat with an `https` website under **Allowed websites**.

## Install

The package is not on npm yet. Install it from its GitHub repository. The version
at the end keeps your app on the release you tested.

```sh
npx expo install expo-audio expo-crypto expo-document-picker expo-file-system \
  expo-image-manipulator expo-image-picker expo-secure-store expo-video \
  react-native-safe-area-context react-native-svg
npm install github:FalconAgentStudio/chat-react-native#v0.2.0
```

Add the plugin to `app.json`, then make a new native build (`npx expo run:ios`,
`npx expo run:android` or EAS Build):

```json
{
  "expo": {
    "userInterfaceStyle": "automatic",
    "plugins": ["@falconstudio/chat-react-native"]
  }
}
```

`npx expo install` may have added entries of its own to `plugins`. Keep the ones
your app needs. `expo-audio` turns on background sound unless told otherwise; if
your app plays nothing in the background, write it as
`["expo-audio", { "enableBackgroundPlayback": false }]`.

`userInterfaceStyle` applies to your whole app. Leave it out if your app has no
dark mode; the chat then stays light.

## Show the chat

```tsx
import { FalconChat } from "@falconstudio/chat-react-native";

export function Help({ onClose }: { onClose: () => void }) {
  return (
    <FalconChat
      baseUrl="https://chat.example.com"
      agent="YOUR_CHAT_KEY"
      site="https://www.example.com"
      onClose={onClose}
    />
  );
}
```

| Setting   | What to give                                                                         |
| --------- | ------------------------------------------------------------------------------------ |
| `baseUrl` | The host in your website's chat snippet. `https`, except `localhost` in development. |
| `agent`   | The chat key in that snippet. It is public, so it may be in the app.                 |
| `site`    | One of the chat's allowed websites, exactly: `https`, no path, no final slash.       |

The chat fills its parent. Colours, greeting, suggestions, files and continuing
an earlier chat follow the web chat's settings; there is nothing to copy into the
app. If your app draws a bar above the chat, pass its height as `keyboardOffset`.

`site` says which allowed website the app counts as. It proves nothing about who
is asking, and neither does the chat key. Never put a message key, a site sign-in
key or any other secret in the app.

## Voice calls and the camera

These need four more native libraries, so they are off until you ask for them.

```sh
npx expo install react-native-webrtc react-native-audio-api expo-camera \
  expo-keep-awake
```

```json
"plugins": [["@falconstudio/chat-react-native", { "calls": true }]]
```

If the install line added `react-native-audio-api` to `plugins`, remove that entry.
On its own it turns on background sound and an Android foreground service. If your
app needs those, keep it: your entry then decides, and the chat adds only its
permissions.

```tsx
import { createNativeCall } from "@falconstudio/chat-react-native/calls";

<FalconChat calls={createNativeCall} /* and the settings above */ />;
```

The call button shows only when the agent's web chat has voice on. A phone call
coming in ends the chat's call. Screen sharing is not available.

**Leaving the app.** A call hangs up when your app goes to the background or the
phone is locked, and lets go of the microphone and camera, even if your app may play
sound there. The chat says so when the person comes back. Control Center,
notifications and the call's own microphone and camera questions do not hang up. On
Android, anything else that covers your app does: the photo picker, the phone's
camera, the file chooser, or a permission question from elsewhere in your app. A call
keeps the screen on, so it does not lock by itself.

**Recording.** The app never records on the phone. If the agent's voice settings
record calls, the service does it, and the app shows your recording notice first.
An agent set to record in the browser cannot take calls from the app.

## Signed-in people

Everyone is an unknown visitor until your server says otherwise. It says so with a
sign-in token, the same one your website's chat uses. Turn on site sign-in in the web
chat's settings, keep its key on your server, and have the app ask for a token:

```tsx
<FalconChat
  person={user?.id}
  overrides={{
    getIdentity: async () => {
      if (!user) return "";
      const answer = await fetch("https://www.example.com/api/chat-token", {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!answer.ok) throw new Error("No chat token");
      return (await answer.json()).token;
    },
  }}
  onReady={(chat) => (openChat.current = chat)}
  /* and the settings above */
/>
```

On your server, check who is signed in, then sign a JWT with the key, HS256 only:

| Claim                    | What to give                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `sub`                    | Your own stable id for the person.                                                       |
| `aud`                    | The chat key, as in `agent`.                                                             |
| `iat`, `exp`             | Now, and a few minutes later.                                                            |
| `jti`                    | A new random id each time.                                                               |
| `name`, `email`, `phone` | Optional. They fill in the person's contact.                                             |
| Anything else, flat      | Optional. Facts about the person that the agent may rely on, as your server signed them. |

Return a fresh token each time the chat asks, an empty string when nobody is signed in,
and throw when you could not find out. A chat kept on the phone stays hidden until the
answer has been checked. No answer in 15 seconds counts as a failed call.

`person` is your own stable id for them. It keeps people apart on a shared phone and is
not proof of anything. A different `person` opens a different chat. If someone signs in
or out while a chat stays open, call `chat.identify(token)`, or `chat.signOut()` for
nobody, on the chat `onReady` gave you.

When someone signs out, remove what the phone kept:

```ts
import { forgetChat } from "@falconstudio/chat-react-native";

await forgetChat({ baseUrl, agent, person: user.id });
```

Use the same `baseUrl` and `agent` as the chat, and leave `person` out if the chat
had none.

## Tell the agent about the person or the screen

`vars` fills the variables your agent declares, by name. Values are text, numbers or
booleans.

```tsx
<FalconChat
  vars={{ orderId: "4471", plan: "gold", returning: true }}
  onVarsProblem={(told) => console.warn(told)}
  /* and the settings above */
/>
```

**These values are untrusted.** Anyone can change what an app sends. They cannot fill a
tool path, and a variable declared as trusted refuses them. Anything the agent must be
able to rely on goes in the sign-in token, which only your server can sign. Never put a
secret in `vars`.

- They go with the start of the chat and with every message. A change goes with the next
  message, without reconnecting. A voice call does not get them.
- They belong to the person who is here. When someone else signs in they are dropped.
  Give the next person's with `chat.identify(token, { vars })`, change `vars` after
  calling `identify`, or change `person` and `vars` together.
- Each value may be 1024 bytes once percent-encoded, and all of them 8192 together.
  Over that, none are sent.
- `onVarsProblem` gives names, never values. `ignored`: your agent declares no such
  variable. `refused`: they were taken off for the chat to start or a message to go, for
  example because one is declared trusted. `invalid`: a value was too long or of another kind.

## Your own code around the chat

| Setting                 | What it does                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `onReady(chat, say)`    | The open chat, and `say(text)` to send as if it had been typed.                                                                                |
| `onEvent(event)`        | `conversation.started`, `conversation.ended`, `message` and `identified`. What was said is left out unless the web chat's settings include it. |
| `overrides.beforeSend`  | Changes a message, adds `context` or `vars` to it, or returns `null` to block it.                                                              |
| `overrides.getIdentity` | Says who is signed in. See above.                                                                                                              |
| `overrides.translate`   | `translate(key, fallback)` gives any of the chat's own words. Keep the function the same between renders.                                      |
| `overrides.track`       | Everything `onEvent` gets, and which of these functions failed. The chat goes on without one that throws.                                      |

`context` and `vars` do not reach a call: words typed during one join it as they are.

## Permissions

The plugin adds these. People are asked only when they use the thing.

|                          | Without calls              | With calls                                                            |
| ------------------------ | -------------------------- | --------------------------------------------------------------------- |
| iPhone questions         | Camera, photos, microphone | The same                                                              |
| Android, by this package | None                       | Camera, microphone, audio settings, network state, Bluetooth headsets |

iPhone always carries the microphone wording because the picture and sound
libraries refer to the microphone, and App Store review expects a reason. Expo's
libraries also add their own Android permissions, `RECORD_AUDIO` among them, and a
Face ID question the chat never asks. If you have no calls and your app does not
record, list `android.permission.RECORD_AUDIO` in `android.blockedPermissions`.

To use your own words, set them in `ios.infoPlist`, or on the plugin, which wins:

```json
[
  "@falconstudio/chat-react-native",
  {
    "cameraPermission": "Show us the item.",
    "microphonePermission": "Talk to our helper.",
    "photosPermission": "Choose a picture to send."
  }
]
```

## Draw your own chat

`connectNative` gives you the conversation without any screens.

```ts
import { connectNative } from "@falconstudio/chat-react-native/native";

const chat = await connectNative({
  baseUrl: "https://chat.example.com",
  agent: "YOUR_CHAT_KEY",
  site: "https://www.example.com",
});
chat.on("delta", ({ id, text }) => append(id, text));
chat.on("message", (message) => replace(message.id, message));
await chat.send("Where is my order?");
chat.close();
```

- `delta` adds words to a reply, `replace` changes them, and `message` is the
  finished reply. Match them by `id`; the finished one always wins.
- `connectNative` takes `vars` too. Change them with `chat.setVars(vars)`, and listen to
  `chat.on("vars", …)` for the ones that were not taken.
- To sign someone in, give `chat.identify(token)` a fresh site token made by your
  server. While `chat.unsure` is true, hide the chat.
- To come back to a chat, keep `visitorId`, `visitorToken` and `resume` with
  `secureChatStore`, and pass them to `connectNative` next time.
- When the app comes back to the front, the chat fetches what it missed. If its
  session ran out meanwhile it raises `lapsed`: connect again with `resume`.
- For files, pass what `pickFiles` returns. For calls, pass
  `call: createNativeCall()` and close it with the chat.

## If it does not work

| What you see                           | What to check                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| The chat says it is unavailable        | `baseUrl`, the chat key, and that `site` exactly matches an allowed website.             |
| `Cannot find native module`            | Make a new native build after installing. Expo Go will not do.                           |
| No call button                         | `calls={createNativeCall}`, `"calls": true`, a new build, and voice on for the web chat. |
| `install react-native-audio-api first` | Run the install line under Voice calls.                                                  |
| Never dark                             | `userInterfaceStyle` is `automatic`, and the chat's look follows the device.             |
