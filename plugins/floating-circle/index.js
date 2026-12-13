({
  name: "Floating Circle",
  version: "1.1.0",
  description: "A blank draggable floating circle overlay.",
  authors: [{ name: "Kkaixzz" }],
  patches: [],
  onStart: function () {
    var enmity = window.enmity;
    if (!enmity || !enmity.patcher || !enmity.modules) throw new Error("Floating Circle: Distra Enmity API unavailable.");
    var React = enmity.modules.common.React;
    var Native = enmity.modules.common.ReactNative;
    if (!React || !Native || !Native.View || !Native.PanResponder) throw new Error("Floating Circle: React Native unavailable.");
    var plugin = this, injected = false, buildingOverlay = false, diameter = 58;
    function flatten(style) {
      if (!style) return {};
      return Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style;
    }
    function Circle() {
      var size = Native.Dimensions.get("window");
      var state = React.useState({ x: Math.max(12, size.width - diameter - 22), y: Math.max(90, Math.round(size.height * 0.55)) });
      var pos = state[0], setPos = state[1], origin = React.useRef(pos);
      var clamp = function (v, min, max) { return Math.max(min, Math.min(max, v)); };
      var pan = React.useMemo(function () {
        return Native.PanResponder.create({
          onStartShouldSetPanResponder: function () { return true; },
          onMoveShouldSetPanResponder: function (_, g) { return Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2; },
          onPanResponderGrant: function () { origin.current = pos; },
          onPanResponderMove: function (_, g) {
            var s = Native.Dimensions.get("window");
            setPos({ x: clamp(origin.current.x + g.dx, 0, Math.max(0, s.width - diameter)), y: clamp(origin.current.y + g.dy, 0, Math.max(0, s.height - diameter)) });
          },
          onPanResponderRelease: function (_, g) {
            var s = Native.Dimensions.get("window");
            setPos({ x: clamp(origin.current.x + g.dx, 0, Math.max(0, s.width - diameter)), y: clamp(origin.current.y + g.dy, 0, Math.max(0, s.height - diameter)) });
          },
          onPanResponderTerminationRequest: function () { return false; }
        });
      }, [pos]);
      return React.createElement(Native.View, Object.assign({}, pan.panHandlers, {
        collapsable: false, accessible: false, accessibilityElementsHidden: true, importantForAccessibility: "no",
        style: { position: "absolute", left: pos.x, top: pos.y, width: diameter, height: diameter, borderRadius: diameter / 2,
          backgroundColor: "rgba(18,18,20,0.82)", borderWidth: 1, borderColor: "rgba(255,255,255,0.42)",
          shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 12, zIndex: 99999 }
      }));
    }
    function isRoot(type, props) {
      if (type !== Native.View || !props) return false;
      var s = flatten(props.style);
      return s.flex === 1 && s.position !== "absolute" && s.display !== "none";
    }
    plugin.patches.push(enmity.patcher.instead(plugin.name, React, "createElement", function (_, args, original) {
      if (buildingOverlay || injected || !args || !isRoot(args[0], args[1])) return original.apply(null, args);
      injected = true;
      var next = args.slice(), children = next.slice(2);
      next[1] = Object.assign({}, next[1] || {});
      buildingOverlay = true;
      try {
        var circle = original.call(React, Circle, { key: "floating-circle" });
        var overlay = original.call(React, Native.View, { key: "floating-circle-overlay", pointerEvents: "box-none", collapsable: false,
          style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 99999, elevation: 99999 } }, circle);
        next.length = 2;
        next.push.apply(next, children.concat([overlay]));
      } finally { buildingOverlay = false; }
      return original.apply(null, next);
    }));
    enmity.logger.info("Floating Circle loaded");
  },
  onStop: function () {
    (this.patches || []).forEach(function (p) { try { if (typeof p === "function") p(); } catch (_) {} });
    this.patches = [];
  }
});