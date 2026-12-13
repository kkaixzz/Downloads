(() => {
  "use strict";
  const api = globalThis.enmity;
  const NAME = "Profile Badge Studio";
  const VERSION = "4.0.0";
  let store = null, unpatch = null, active = false;
  let React = null, Native = null, originalCreateElement = null;

  function read(key, fallback) { try { return store ? store.get(key, fallback) : fallback; } catch (_) { return fallback; } }
  function write(key, value) { try { if (store) store.set(key, value); } catch (_) {} }
  function assignments() {
    const value = read("assignments", []);
    return Array.isArray(value) ? value.filter(x => x && /^\d{5,25}$/.test(String(x.userId || "")) && x.label) : [];
  }
  function getUserId(props) {
    if (!props) return null;
    const candidates = [props.user, props.profile, props.displayProfile, props.member, props.userInfo, props.message && props.message.author];
    for (const user of candidates) if (user && (user.id || user.userId)) return String(user.id || user.userId);
    for (const key of ["userId", "user_id", "targetUserId"]) if (props[key]) return String(props[key]);
    return null;
  }
  function isProfile(type, props) {
    const name = String(type && (type.displayName || type.name || type.render && type.render.displayName) || "").toLowerCase();
    return /profile|userpopout|usercard|membercard|profileheader/.test(name) || !!(props && (props.displayProfile || props.userInfo));
  }
  function renderBadges(id) {
    if (!id || !read("enabled", true) || !Native || !Native.View || !originalCreateElement) return null;
    const list = assignments().filter(x => String(x.userId) === String(id)).slice(0, 10);
    if (!list.length) return null;
    return originalCreateElement(Native.View, {
      key: "profile-badge-studio",
      style: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 6, marginBottom: 5 }
    }, ...list.map((item, index) =>
      originalCreateElement(Native.View, {
        key: String(index),
        style: {
          flexDirection: "row", alignItems: "center", paddingHorizontal: 9,
          paddingVertical: 5, marginRight: 5, marginTop: 5, borderRadius: 999,
          backgroundColor: /^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color : "#5865F2",
          borderWidth: 1, borderColor: "rgba(255,255,255,0.24)"
        }
      }, originalCreateElement(Native.Text, {
        style: { color: "#fff", fontSize: 11, fontWeight: "800" }
      }, (item.icon ? String(item.icon).slice(0, 3) + " " : "") + String(item.label).slice(0, 30)))
    ));
  }

  function onStart() {
    if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") throw new Error("Distra Enmity plugin API unavailable.");
    if (!api.patcher || typeof api.patcher.instead !== "function") throw new Error("Distra plugin patcher unavailable.");
    React = api.modules && api.modules.common && api.modules.common.React;
    Native = api.modules && api.modules.common && api.modules.common.ReactNative;
    if (!React || !Native || typeof React.createElement !== "function") throw new Error("Distra React modules unavailable.");
    store = api.settings && typeof api.settings.create === "function" ? api.settings.create(NAME) : store;
    originalCreateElement = React.createElement.bind(React);
    active = true;
    unpatch = api.patcher.instead(NAME, React, "createElement", (_this, args, original) => {
      if (!active || !Array.isArray(args) || !isProfile(args[0], args[1])) return original(...args);
      const id = getUserId(args[1] || {});
      const extra = renderBadges(id);
      if (!extra) return original(...args);
      const Profile = args[0];
      const Wrapped = function ProfileBadgeStudioWrapped(props) {
        return originalCreateElement(React.Fragment || Native.View, null,
          originalCreateElement(Profile, props), extra);
      };
      Wrapped.displayName = "ProfileBadgeStudioWrapped";
      const next = args.slice();
      next[0] = Wrapped;
      return original(...next);
    });
  }
  function onStop() {
    active = false;
    if (typeof unpatch === "function") { try { unpatch(); } catch (_) {} unpatch = null; }
  }

  function getSettingsPanel({ settings }) {
    store = settings || store;
    const R = api.modules.common.React, N = api.modules.common.ReactNative, h = R.createElement;
    const { View, Text, ScrollView, TextInput, Pressable, Switch } = N;
    function Manager() {
      const [items, setItems] = R.useState(assignments());
      const [userId, setUserId] = R.useState("");
      const [label, setLabel] = R.useState("");
      const [icon, setIcon] = R.useState("✦");
      const [color, setColor] = R.useState("#5865F2");
      const [enabled, setEnabled] = R.useState(read("enabled", true));
      const saveItems = next => { setItems(next); write("assignments", next); };
      const field = { color: "#fff", backgroundColor: "#111", borderWidth: 1, borderColor: "#303030", borderRadius: 10, padding: 11, marginTop: 8, fontSize: 13 };
      const input = (value, change, placeholder) => h(TextInput, { value, onChangeText: change, placeholder, placeholderTextColor: "#777", autoCapitalize: "none", style: field });
      const button = (title, action, secondary) => h(Pressable, {
        onPress: action,
        style: { padding: 12, borderRadius: 10, marginTop: 9, alignItems: "center", backgroundColor: secondary ? "#171717" : "#5865F2", borderWidth: secondary ? 1 : 0, borderColor: "#333" }
      }, h(Text, { style: { color: "#fff", fontWeight: "800", fontSize: 13 } }, title));
      const add = () => {
        const id = userId.trim(), name = label.trim();
        if (!/^\d{5,25}$/.test(id) || !name) {
          if (api.toasts && api.toasts.showToast) api.toasts.showToast("Enter a valid user ID and badge name.");
          return;
        }
        if (items.length >= 100) { if (api.toasts && api.toasts.showToast) api.toasts.showToast("Badge limit reached (100)."); return; }
        saveItems(items.concat([{ userId: id, label: name.slice(0, 30), icon: icon.trim().slice(0, 3), color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#5865F2" }]));
        setLabel("");
        if (api.toasts && api.toasts.showToast) api.toasts.showToast("Fake badge added.");
      };
      const rows = items.map((item, index) => h(View, {
        key: item.userId + ":" + index,
        style: { flexDirection: "row", alignItems: "center", padding: 11, borderTopWidth: 1, borderTopColor: "#222" }
      },
        h(View, { style: { flex: 1 } },
          h(Text, { style: { color: "#eee", fontWeight: "700", fontSize: 13 } }, (item.icon || "✦") + "  " + item.label),
          h(Text, { style: { color: "#888", fontSize: 10, marginTop: 3 } }, "User ID: " + item.userId)
        ),
        h(Pressable, { onPress: () => saveItems(items.filter((_, i) => i !== index)), style: { padding: 8, backgroundColor: "#292020", borderRadius: 8 } },
          h(Text, { style: { color: "#ff9999", fontWeight: "800" } }, "Remove"))
      ));
      return h(ScrollView, { style: { flex: 1, backgroundColor: "#000" }, contentContainerStyle: { padding: 15, paddingBottom: 35 } },
        h(View, { style: { padding: 16, backgroundColor: "#101010", borderRadius: 15, borderWidth: 1, borderColor: "#292929", marginBottom: 14 } },
          h(Text, { style: { color: "#fff", fontSize: 21, fontWeight: "900" } }, "PROFILE BADGE STUDIO"),
          h(Text, { style: { color: "#aaa", fontSize: 12, lineHeight: 18, marginTop: 7 } }, "Create clearly labelled cosmetic badges for profiles on this Distra client. They are not genuine Discord badges and grant no perks or permissions.")
        ),
        h(View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 13, backgroundColor: "#101010", borderRadius: 12 } },
          h(View, { style: { flex: 1, paddingRight: 12 } },
            h(Text, { style: { color: "#eee", fontWeight: "700" } }, "Enable badge display"),
            h(Text, { style: { color: "#888", fontSize: 11, marginTop: 3 } }, "Show saved cosmetic labels on matching profiles.")
          ),
          h(Switch, { value: enabled, onValueChange: value => { setEnabled(value); write("enabled", value); } })
        ),
        h(View, { style: { marginTop: 15, padding: 14, backgroundColor: "#101010", borderRadius: 12, borderWidth: 1, borderColor: "#292929" } },
          h(Text, { style: { color: "#fff", fontWeight: "800", fontSize: 14 } }, "ADD A BADGE"),
          input(userId, setUserId, "Discord user ID"),
          input(label, setLabel, "Badge label (e.g. Nitro (Fake))"),
          h(View, { style: { flexDirection: "row", gap: 8 } },
            h(View, { style: { flex: 1 } }, input(icon, setIcon, "Icon / emoji")),
            h(View, { style: { flex: 1 } }, input(color, setColor, "Color e.g. #5865F2"))
          ),
          button("Add badge", add, false)
        ),
        h(View, { style: { marginTop: 15, backgroundColor: "#101010", borderRadius: 12, borderWidth: 1, borderColor: "#292929", overflow: "hidden" } },
          h(Text, { style: { color: "#cbd0d9", fontSize: 11, fontWeight: "800", padding: 13 } }, "SAVED BADGES (" + items.length + ")"),
          ...(rows.length ? rows : [h(Text, { key: "empty", style: { color: "#888", padding: 13, fontSize: 12 } }, "No badges added yet.")])
        ),
        button("Reset all badges", () => saveItems([]), true)
      );
    }
    return h(Manager);
  }

  api.plugins.registerPlugin({
    name: NAME, version: VERSION,
    description: "Create clearly labelled, client-side fake profile badges.",
    authors: [{ name: "Kkaixzz" }],
    onStart, onStop, getSettingsPanel
  });
})();
