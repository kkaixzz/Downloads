(() => {
  "use strict";

  const api = globalThis.enmity;
  const NAME = "Roblox Liquid Glass";
  const VERSION = "4.0.0";
  const DEFAULTS = {
    rounded: true,
    glassEdges: true,
    compact: false,
    softenButtons: true,
    softenCards: true
  };
  const RADIUS_KEYS = [
    "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
    "borderBottomLeftRadius", "borderBottomRightRadius",
    "borderTopStartRadius", "borderTopEndRadius",
    "borderBottomStartRadius", "borderBottomEndRadius"
  ];
  const STYLE_KEYS = [
    "style", "containerStyle", "contentContainerStyle",
    "wrapperStyle", "imageStyle", "maskStyle"
  ];

  let unpatch = null;
  let settingsStore = null;
  let enabled = false;

  function getSetting(key) {
    try {
      return settingsStore ? settingsStore.get(key, DEFAULTS[key]) : DEFAULTS[key];
    } catch (_) {
      return DEFAULTS[key];
    }
  }

  function setSetting(key, value) {
    try {
      if (settingsStore) settingsStore.set(key, value);
    } catch (_) {}
  }

  function polishStyle(style) {
    if (!style || typeof style !== "object") return style;
    if (Array.isArray(style)) {
      let changed = false;
      const output = style.map(item => {
        const value = polishStyle(item);
        if (value !== item) changed = true;
        return value;
      });
      return changed ? output : style;
    }

    let output = null;
    const edit = () => output || (output = { ...style });

    if (getSetting("rounded")) {
      for (const key of RADIUS_KEYS) {
        const value = style[key];
        if (typeof value !== "number" || value <= 0 || value >= 100) continue;
        const radius = Math.max(10, Math.min(20, value));
        if (radius !== value) edit()[key] = radius;
      }
    }

    if (getSetting("glassEdges") && typeof style.backgroundColor === "string") {
      const bg = style.backgroundColor.toLowerCase();
      if (bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") {
        const target = edit();
        if (target.borderWidth == null || target.borderWidth < 1) target.borderWidth = 1;
        if (!target.borderColor) target.borderColor = "rgba(255,255,255,0.13)";
      }
    }

    if (getSetting("compact")) {
      for (const key of ["padding", "paddingHorizontal", "paddingVertical"]) {
        if (typeof style[key] === "number" && style[key] > 12) {
          edit()[key] = Math.max(8, Math.round(style[key] * 0.82));
        }
      }
      if (typeof style.gap === "number" && style.gap > 8) {
        edit().gap = Math.max(4, Math.round(style.gap * 0.8));
      }
    }
    return output || style;
  }

  function polishProps(args) {
    if (!Array.isArray(args) || !args.length) return args;
    const props = args[1];
    if (!props || typeof props !== "object") return args;
    let next = props;

    for (const key of STYLE_KEYS) {
      if (!props[key] || typeof props[key] !== "object") continue;
      const changed = polishStyle(props[key]);
      if (changed !== props[key]) {
        if (next === props) next = { ...props };
        next[key] = changed;
      }
    }
    if (next === props) return args;
    const result = args.slice();
    result[1] = next;
    return result;
  }

  function onStart() {
    if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
      throw new Error("Distra Enmity plugin API is unavailable.");
    }
    const React = api.modules && api.modules.common && api.modules.common.React;
    if (!React || typeof React.createElement !== "function") {
      throw new Error("Distra React module is unavailable.");
    }
    if (!api.patcher || typeof api.patcher.instead !== "function") {
      throw new Error("Distra patcher API is unavailable.");
    }

    enabled = true;
    unpatch = api.patcher.instead(NAME, React, "createElement", (_this, args, original) => {
      if (!enabled) return original(...args);
      return original(...polishProps(args));
    });

    if (api.logger && api.logger.log) api.logger.log(NAME + " v" + VERSION + " enabled");
  }

  function onStop() {
    enabled = false;
    if (typeof unpatch === "function") {
      try { unpatch(); } catch (_) {}
      unpatch = null;
    }
  }

  function getSettingsPanel({ settings }) {
    settingsStore = settings;
    const React = api.modules.common.React;
    const RN = api.modules.common.ReactNative;
    const h = React.createElement;
    const View = RN.View;
    const Text = RN.Text;
    const ScrollView = RN.ScrollView;
    const Switch = RN.Switch;
    const Pressable = RN.Pressable;

    const palette = {
      bg: "#111722",
      card: "#1b2636",
      blue: "#3b82f6",
      text: "#f4f7fb",
      muted: "#aab7c8",
      line: "rgba(255,255,255,0.10)"
    };

    function SettingRow({ title, detail, setting }) {
      const [value, setValue] = React.useState(getSetting(setting));
      return h(View, {
        style: {
          flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          paddingVertical: 13, paddingHorizontal: 14, borderBottomWidth: 1,
          borderBottomColor: palette.line
        }
      },
        h(View, { style: { flex: 1, paddingRight: 12 } },
          h(Text, { style: { color: palette.text, fontSize: 15, fontWeight: "600" } }, title),
          h(Text, { style: { color: palette.muted, fontSize: 12, marginTop: 3 } }, detail)
        ),
        h(Switch, {
          value,
          onValueChange: next => {
            setValue(next);
            setSetting(setting, next);
          },
          trackColor: { false: "#465264", true: palette.blue },
          thumbColor: "#ffffff"
        })
      );
    }

    function Section({ title, children }) {
      return h(View, { style: { marginBottom: 16 } },
        h(Text, { style: { color: palette.blue, fontSize: 12, fontWeight: "800", marginBottom: 8, letterSpacing: 1 } }, title.toUpperCase()),
        h(View, { style: { backgroundColor: palette.card, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: palette.line } }, children)
      );
    }

    return h(ScrollView, {
      style: { flex: 1, backgroundColor: palette.bg },
      contentContainerStyle: { padding: 16, paddingBottom: 32 }
    },
      h(View, { style: { padding: 18, borderRadius: 20, backgroundColor: "#172b49", borderWidth: 1, borderColor: "rgba(105,165,255,0.35)", marginBottom: 18 } },
        h(Text, { style: { color: "#ffffff", fontSize: 21, fontWeight: "900" } }, "ROBLOX LIQUID GLASS"),
        h(Text, { style: { color: "#c5d9f5", fontSize: 12, marginTop: 5 } }, "Version " + VERSION + "  •  Keep Discord navigation, refresh its look.")
      ),
      h(Section, { title: "Appearance" },
        h(SettingRow, { title: "Rounded surfaces", detail: "Softer corners on existing cards and panels.", setting: "rounded" }),
        h(SettingRow, { title: "Liquid Glass edges", detail: "Subtle light borders on colored surfaces.", setting: "glassEdges" }),
        h(SettingRow, { title: "Compact spacing", detail: "Slightly tighter padding and gaps where supported.", setting: "compact" })
      ),
      h(Section, { title: "Interface polish" },
        h(SettingRow, { title: "Softer buttons", detail: "Use the shared rounded-surface treatment on button styles.", setting: "softenButtons" }),
        h(SettingRow, { title: "Softer cards", detail: "Use the shared rounded-surface treatment on card styles.", setting: "softenCards" })
      ),
      h(Pressable, {
        onPress: () => {
          Object.keys(DEFAULTS).forEach(key => setSetting(key, DEFAULTS[key]));
        },
        style: { padding: 14, borderRadius: 14, backgroundColor: "#26364d", alignItems: "center", borderWidth: 1, borderColor: palette.line }
      }, h(Text, { style: { color: palette.text, fontWeight: "700" } }, "Restore default settings")),
      h(Text, { style: { color: palette.muted, fontSize: 11, marginTop: 14, lineHeight: 16 } },
        "This plugin enhances existing Discord components. It does not replace Discord navigation, create Roblox account features, or provide true system-level backdrop blur. Some styles depend on the current Distra/Discord version.")
    );
  }

  if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
    throw new Error("Roblox Liquid Glass v4 requires Distra's Enmity-compatible plugin loader.");
  }

  api.plugins.registerPlugin({
    name: NAME,
    version: VERSION,
    description: "Roblox-inspired visual enhancement with configurable Liquid Glass styling and compact layout options.",
    authors: [{ name: "Kkaixzz" }],
    onStart,
    onStop,
    getSettingsPanel
  });
})();