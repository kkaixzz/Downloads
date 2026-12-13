(() => {
  "use strict";

  const api = globalThis.enmity;
  const NAME = "Client Profile Badges";
  const VERSION = "1.0.0";
  const DEFAULTS = { assignments: [] };
  const PROFILE_NAMES = [
    "UserProfile", "UserPopout", "ProfileHeader", "ProfileCard",
    "UserProfileModal", "UserProfileHeader", "ProfileBody"
  ];
  let settingsStore = null;
  let unpatch = null;
  let active = false;
  let React = null;
  let RN = null;
  let originalCreateElement = null;

  function getAssignments() {
    try {
      const value = settingsStore && settingsStore.get("assignments", DEFAULTS.assignments);
      return Array.isArray(value) ? value : DEFAULTS.assignments;
    } catch (_) { return DEFAULTS.assignments; }
  }
  function saveAssignments(value) {
    try { if (settingsStore) settingsStore.set("assignments", value); } catch (_) {}
  }
  function getUserId(props) {
    if (!props) return null;
    const user = props.user || props.profile || props.displayProfile || props.member;
    const id = (user && (user.id || user.userId)) || props.userId ||
      props.user_id || (props.channel && props.channel.recipients && props.channel.recipients[0]);
    return id == null ? null : String(id);
  }
  function badgeStrip(userId) {
    const items = getAssignments().filter(item =>
      item && String(item.userId || "") === String(userId) && item.label
    );
    if (!items.length) return null;
    const h = originalCreateElement;
    const View = RN && RN.View;
    const Text = RN && RN.Text;
    if (!View || !Text) return null;
    return h(View, {
      style: {
        flexDirection: "row", flexWrap: "wrap", alignItems: "center",
        marginTop: 8, marginBottom: 4, gap: 6
      }
    }, ...items.slice(0, 12).map((item, index) =>
      h(View, {
        key: String(index) + String(item.label),
        style: {
          flexDirection: "row", alignItems: "center", paddingHorizontal: 9,
          paddingVertical: 5, borderRadius: 999, backgroundColor: item.color || "#5865F2",
          borderWidth: 1, borderColor: "rgba(255,255,255,0.22)"
        }
      },
        item.icon ? h(Text, { style: { color: "#fff", fontSize: 11, marginRight: 4 } }, String(item.icon).slice(0, 4)) : null,
        h(Text, { style: { color: "#fff", fontSize: 11, fontWeight: "800" } }, String(item.label).slice(0, 24))
      )
    ));
  }
  function isProfileComponent(type) {
    if (typeof type !== "function" && typeof type !== "object") return false;
    const name = String(type.displayName || type.name || (type.render && type.render.displayName) || "");
    return PROFILE_NAMES.some(part => name.toLowerCase().includes(part.toLowerCase()));
  }
  function makeWrapped(type) {
    function ClientBadgeProfileWrapper(props) {
      const rendered = originalCreateElement(type, props);
      const id = getUserId(props);
      const badges = id ? badgeStrip(id) : null;
      if (!badges) return rendered;
      return originalCreateElement(React.Fragment, null, rendered, badges);
    }
    ClientBadgeProfileWrapper.displayName = "ClientBadgeProfileWrapper";
    return ClientBadgeProfileWrapper;
  }

  function onStart() {
    if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
      throw new Error("Distra Enmity plugin API is unavailable.");
    }
    React = api.modules && api.modules.common && api.modules.common.React;
    RN = api.modules && api.modules.common && api.modules.common.ReactNative;
    if (!React || typeof React.createElement !== "function" || !RN) {
      throw new Error("Distra React modules are unavailable.");
    }
    if (!api.patcher || typeof api.patcher.instead !== "function") {
      throw new Error("Distra patcher API is unavailable.");
    }
    settingsStore = api.settings && api.settings.create ? api.settings.create(NAME) : null;
    originalCreateElement = React.createElement.bind(React);
    active = true;
    unpatch = api.patcher.instead(NAME, React, "createElement", (_this, args, original) => {
      if (!active || !Array.isArray(args) || !isProfileComponent(args[0])) {
        return original(...args);
      }
      const next = args.slice();
      next[0] = makeWrapped(args[0]);
      return original(...next);
    });
    if (api.logger && api.logger.log) api.logger.log(NAME + " v" + VERSION + " enabled");
  }

  function onStop() {
    active = false;
    if (typeof unpatch === "function") {
      try { unpatch(); } catch (_) {}
      unpatch = null;
    }
  }

  function getSettingsPanel({ settings }) {
    settingsStore = settings;
    const R = api.modules.common.React;
    const Native = api.modules.common.ReactNative;
    const h = R.createElement;
    const View = Native.View, Text = Native.Text, TextInput = Native.TextInput;
    const ScrollView = Native.ScrollView, Pressable = Native.Pressable;
    const colors = {
      bg: "#101522", card: "#1b2638", text: "#f4f7ff",
      muted: "#aab6ca", accent: "#668dff", border: "rgba(255,255,255,0.10)"
    };

    function BadgeManager() {
      const [userId, setUserId] = R.useState("");
      const [label, setLabel] = R.useState("");
      const [icon, setIcon] = R.useState("✦");
      const [color, setColor] = R.useState("#5865F2");
      const [items, setItems] = R.useState(getAssignments());

      function persist(next) {
        setItems(next);
        saveAssignments(next);
      }
      function addBadge() {
        const cleanId = userId.trim();
        const cleanLabel = label.trim();
        if (!cleanId || !cleanLabel) return;
        persist(items.concat([{
          userId: cleanId,
          label: cleanLabel.slice(0, 24),
          icon: icon.trim().slice(0, 4),
          color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#5865F2"
        }]));
        setLabel("");
      }
      const inputStyle = {
        color: colors.text, backgroundColor: "#111b2b", borderWidth: 1,
        borderColor: colors.border, borderRadius: 11, paddingHorizontal: 12,
        paddingVertical: 10, marginTop: 7, fontSize: 13
      };
      function field(value, setter, placeholder, extra) {
        return h(TextInput, {
          value, onChangeText: setter, placeholder,
          placeholderTextColor: "#78869d", style: [inputStyle, extra || {}],
          autoCapitalize: "none"
        });
      }
      return h(ScrollView, {
        style: { flex: 1, backgroundColor: colors.bg },
        contentContainerStyle: { padding: 16, paddingBottom: 32 }
      },
        h(View, { style: { padding: 18, borderRadius: 18, backgroundColor: "#1b3157", borderWidth: 1, borderColor: "rgba(120,165,255,.35)", marginBottom: 16 } },
          h(Text, { style: { color: "#fff", fontSize: 20, fontWeight: "900" } }, "CLIENT PROFILE BADGES"),
          h(Text, { style: { color: "#c9d9f5", fontSize: 12, marginTop: 5, lineHeight: 17 } },
            "Create custom labels that appear on selected profiles in your Distra client. These are local decorations, not official Discord badges.")
        ),
        h(View, { style: { padding: 14, borderRadius: 15, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, marginBottom: 14 } },
          h(Text, { style: { color: colors.text, fontSize: 15, fontWeight: "800" } }, "Create a badge"),
          field(userId, setUserId, "Discord user ID"),
          field(label, setLabel, "Badge name (e.g. VIP, Friend, Creator)"),
          h(View, { style: { flexDirection: "row", gap: 8 } },
            h(View, { style: { flex: 1 } }, field(icon, setIcon, "Icon (e.g. ★)")),
            h(View, { style: { flex: 1 } }, field(color, setColor, "Color e.g. #5865F2"))
          ),
          h(Pressable, {
            onPress: addBadge,
            style: { marginTop: 12, backgroundColor: colors.accent, padding: 12, borderRadius: 11, alignItems: "center" }
          }, h(Text, { style: { color: "#fff", fontWeight: "800" } }, "Add badge"))
        ),
        h(Text, { style: { color: colors.text, fontWeight: "800", fontSize: 14, marginBottom: 8 } }, "Your badges (" + items.length + ")"),
        items.length ? items.map((item, index) =>
          h(View, {
            key: String(index),
            style: { flexDirection: "row", alignItems: "center", padding: 11, borderRadius: 12, backgroundColor: colors.card, marginBottom: 7, borderWidth: 1, borderColor: colors.border }
          },
            h(View, { style: { backgroundColor: item.color || colors.accent, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, flexDirection: "row", alignItems: "center" } },
              h(Text, { style: { color: "#fff", fontSize: 11, fontWeight: "800" } }, (item.icon || "") + " " + item.label)
            ),
            h(View, { style: { flex: 1, marginLeft: 9 } },
              h(Text, { style: { color: colors.muted, fontSize: 10 } }, "User ID: " + item.userId)
            ),
            h(Pressable, {
              onPress: () => persist(items.filter((_, i) => i !== index)),
              style: { padding: 7, borderRadius: 8, backgroundColor: "#442b3a" }
            }, h(Text, { style: { color: "#ffd5e2", fontWeight: "800" } }, "Remove"))
          )
        ) : h(Text, { style: { color: colors.muted, fontSize: 12, paddingVertical: 10 } }, "No badges yet. Add one above."),
        h(Text, { style: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 14 } },
          "Note: profile insertion depends on the component names exposed by your Distra/Discord build. If your profile does not show the badges, send a screenshot and the plugin can be adjusted for that build.")
      );
    }
    return h(BadgeManager);
  }

  if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
    throw new Error("Client Profile Badges requires Distra's Enmity-compatible plugin loader.");
  }
  api.plugins.registerPlugin({
    name: NAME,
    version: VERSION,
    description: "Adds custom local-only badges to selected Discord profiles.",
    authors: [{ name: "Kkaixzz" }],
    onStart,
    onStop,
    getSettingsPanel
  });
})();