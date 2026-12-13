(() => {
  const enmity = globalThis.enmity;
  const PLUGIN_NAME = "Roblox Liquid Glass";
  const RADIUS_KEYS = [
    "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
    "borderBottomLeftRadius", "borderBottomRightRadius",
    "borderTopStartRadius", "borderTopEndRadius",
    "borderBottomStartRadius", "borderBottomEndRadius"
  ];
  let unpatches = [];
  let enabled = true;

  function polishStyle(style) {
    if (!style || typeof style !== "object") return style;
    if (Array.isArray(style)) {
      let changed = false;
      const result = style.map(item => {
        const next = polishStyle(item);
        if (next !== item) changed = true;
        return next;
      });
      return changed ? result : style;
    }
    let next = null;
    for (const key of RADIUS_KEYS) {
      const value = style[key];
      if (typeof value !== "number" || value <= 0 || value >= 100) continue;
      const polished = Math.max(10, Math.min(18, value));
      if (polished !== value) {
        if (!next) next = { ...style };
        next[key] = polished;
      }
    }
    if (typeof style.backgroundColor === "string") {
      const bg = style.backgroundColor.toLowerCase();
      if (bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") {
        if (!next) next = { ...style };
        if (next.borderWidth == null || next.borderWidth < 1) next.borderWidth = 1;
        if (!next.borderColor) next.borderColor = "rgba(255,255,255,0.12)";
      }
    }
    return next || style;
  }

  function polishProps(args) {
    const props = args[1];
    if (!props || typeof props !== "object") return args;
    let next = props;
    for (const key of ["style", "containerStyle", "contentContainerStyle", "wrapperStyle"]) {
      if (!props[key] || typeof props[key] !== "object") continue;
      const polished = polishStyle(props[key]);
      if (polished !== props[key]) {
        if (next === props) next = { ...props };
        next[key] = polished;
      }
    }
    if (next !== props) args[1] = next;
    return args;
  }

  function start() {
    if (!enmity || !enmity.modules || !enmity.patcher) {
      throw new Error("Distra Enmity compatibility API is unavailable");
    }
    const React = enmity.modules.common && enmity.modules.common.React;
    if (!React || typeof React.createElement !== "function") {
      throw new Error("Could not locate React.createElement");
    }
    unpatches.push(enmity.patcher.instead(
      PLUGIN_NAME,
      React,
      "createElement",
      (_self, args, original) => original(...(enabled ? polishProps(args) : args))
    ));
    enmity.logger && enmity.logger.log("Roblox Liquid Glass enabled");
  }

  function stop() {
    for (const unpatch of unpatches.splice(0)) {
      try { unpatch(); } catch (_) {}
    }
  }

  enmity.plugins.registerPlugin({
    name: PLUGIN_NAME,
    version: "1.1.0",
    description: "Roblox-inspired rounded Discord surfaces with subtle Liquid Glass edge highlights.",
    authors: [{ name: "Kkaixzz" }],
    onStart: start,
    onStop: stop
  });
})();
