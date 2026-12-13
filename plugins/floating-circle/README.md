# Floating Circle

A minimal Distra plugin that adds one blank, draggable circle above the app UI.

## Install

Use this plugin directory URL in Distra:

`https://raw.githubusercontent.com/kkaixzz/Downloads/main/plugins/floating-circle/`

Distra reads `manifest.json` and then loads `index.js` from that directory.

## Behavior

- Displays a plain, dark translucent circle with a subtle outline.
- Drag it anywhere within the visible app window.
- No label, icon, menu, or action is attached to the circle.
- Disabling or uninstalling the plugin removes its React patch.

## Compatibility

Built for Distra's native plugin format (spec 1). It is not an Enmity, Vendetta, or Bunny plugin.

The overlay is injected into the first full-screen React Native View encountered after the plugin starts. Exact placement can vary with Distra/Discord app builds, so runtime testing is still needed.
