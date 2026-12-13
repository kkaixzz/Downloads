(() => {
  "use strict";

  const api = globalThis.enmity;
  const NAME = "Roblox Liquid Glass";
  const VERSION = "1.2.0";
  const RADIUS_PROPS = [
    "borderRadius",
    "borderTopLeftRadius",
    "borderTopRightRadius",
    "borderBottomLeftRadius",
    "borderBottomRightRadius",
    "borderTopStartRadius",
    "borderTopEndRadius",
    "borderBottomStartRadius",
    "borderBottomEndRadius"
  ];
  const STYLE_PROPS = [
    "style",
    "containerStyle",
    "contentContainerStyle",
    "wrapperStyle",
    "imageStyle",
    "maskStyle"
  ];

  let unpatch = null;
  let active = true;

  function polishStyle(style) {
    if (!style || typeof style !== "object") return style;

    if (Array.isArray(style)) {
      let changed = false;
      const result = style.map((item) => {
        const polished = polishStyle(item);
        if (polished !== item) changed = true;
        return polished;
      });
      return changed ? result : style;
    }

    let result = null;
    const edit = () => {
      if (!result) result = { ...style };
      return result;
    };

    for (const key of RADIUS_PROPS) {
      const value = style[key];
      // Keep circles and large pill shapes intact.
      if (typeof value !== "number" || value <= 0 || value >= 100) continue;
      const next = Math.max(10, Math.min(18, value));
      if (next !== value) edit()[key] = next;
    }

    const background = typeof style.backgroundColor === "string"
      ? style.backgroundColor.toLowerCase()
      : "";
    if (background && background !== "transparent" && background !== "rgba(0, 0, 0, 0)") {
      const target = edit();
      if (target.borderWidth == null || target.borderWidth < 1) target.borderWidth = 1;
      if (!target.borderColor) target.borderColor = "rgba(255,255,255,0.12)";
    }

    return result || style;
  }

  function polishProps(args) {
    if (!Array.isArray(args) || !args.length) return args;
    const props = args[1];
    if (!props || typeof props !== "object") return args;

    let nextProps = props;
    for (const key of STYLE_PROPS) {
      const value = props[key];
      if (!value || typeof value !== "object") continue;
      const nextValue = polishStyle(value);
      if (nextValue !== value) {
        if (nextProps === props) nextProps = { ...props };
        nextProps[key] = nextValue;
      }
    }

    if (nextProps !== props) {
      const nextArgs = args.slice();
      nextArgs[1] = nextProps;
      return nextArgs;
    }
    return args;
  }

  function onStart() {
    if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
      throw new Error("Distra Enmity plugin API was not found. Update Distra and try again.");
    }
    if (!api.modules || !api.modules.common || !api.modules.common.React) {
      throw new Error("Distra React module was not available.");
    }
    if (!api.patcher || typeof api.patcher.instead !== "function") {
      throw new Error("Distra patcher API was not available.");
    }

    const React = api.modules.common.React;
    if (typeof React.createElement !== "function") {
      throw new Error("React.createElement was not available.");
    }

    unpatch = api.patcher.instead(
      NAME,
      React,
      "createElement",
      (_this, args, original) => {
        if (!active) return original(...args);
        return original(...polishProps(args));
      }
    );

    if (api.logger && typeof api.logger.log === "function") {
      api.logger.log(NAME + " " + VERSION + " started");
    }
  }

  function onStop() {
    active = false;
    if (typeof unpatch === "function") {
      try { unpatch(); } catch (_) {}
      unpatch = null;
    }
  }

  // Distra's Enmity-compatible loader requires explicit registration
  // while evaluating the plugin source.
  if (!api || !api.plugins || typeof api.plugins.registerPlugin !== "function") {
    throw new Error("This plugin requires Distra's Enmity-compatible plugin loader.");
  }

  api.plugins.registerPlugin({
    name: NAME,
    version: VERSION,
    description: "Roblox-inspired rounded surfaces and subtle Liquid Glass edge highlights.",
    authors: [{ name: "Kkaixzz" }],
    onStart,
    onStop
  });
})();