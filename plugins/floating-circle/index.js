(() => {
  "use strict";

  let api = null;
  let React = null;
  let Native = null;
  let unpatch = null;
  let injected = false;

  function flattenStyle(style) {
    if (!style) return {};
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
    return style;
  }

  function FloatingCircle() {
    const dimensions = Native.Dimensions.get("window");
    const width = 58;
    const height = 58;
    const [position, setPosition] = React.useState(() => ({
      x: Math.max(12, dimensions.width - width - 22),
      y: Math.max(90, Math.round(dimensions.height * 0.55))
    }));
    const origin = React.useRef(position);

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const responder = React.useMemo(() => Native.PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
      onPanResponderGrant: () => {
        origin.current = position;
      },
      onPanResponderMove: (_event, gesture) => {
        const windowSize = Native.Dimensions.get("window");
        setPosition({
          x: clamp(origin.current.x + gesture.dx, 0, Math.max(0, windowSize.width - width)),
          y: clamp(origin.current.y + gesture.dy, 0, Math.max(0, windowSize.height - height))
        });
      },
      onPanResponderRelease: (_event, gesture) => {
        const windowSize = Native.Dimensions.get("window");
        setPosition({
          x: clamp(origin.current.x + gesture.dx, 0, Math.max(0, windowSize.width - width)),
          y: clamp(origin.current.y + gesture.dy, 0, Math.max(0, windowSize.height - height))
        });
      },
      onPanResponderTerminationRequest: () => false
    }), [position]);

    return React.createElement(
      Native.View,
      Object.assign({}, responder.panHandlers, {
        collapsable: false,
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: "no",
        style: {
          position: "absolute",
          left: position.x,
          top: position.y,
          width,
          height,
          borderRadius: width / 2,
          backgroundColor: "rgba(18, 18, 20, 0.82)",
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.42)",
          shadowColor: "#000000",
          shadowOpacity: 0.28,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 12,
          zIndex: 99999
        }
      })
    );
  }

  function hasFlexRoot(props) {
    const style = flattenStyle(props && props.style);
    return style.flex === 1 && style.position !== "absolute" &&
      style.display !== "none";
  }

  function start(pluginApi) {
    api = pluginApi;
    React = api.common && api.common.React;
    Native = api.common && api.common.ReactNative;

    if (!React || !Native || !Native.View || !Native.PanResponder ||
        typeof React.createElement !== "function") {
      throw new Error("Floating Circle: Distra React Native modules are unavailable.");
    }

    injected = false;
    unpatch = api.patcher.instead("createElement", React, (args, original) => {
      if (!injected && Array.isArray(args) && args[0] === Native.View &&
          hasFlexRoot(args[1])) {
        injected = true;
        const next = args.slice();
        const props = Object.assign({}, next[1] || {});
        const children = next.slice(2);
        const overlay = original(Native.View, {
          pointerEvents: "box-none",
          collapsable: false,
          style: {
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 99999,
            elevation: 99999
          }
        }, original(FloatingCircle, { key: "distra-floating-circle" }));

        next[1] = props;
        next.length = 2;
        next.push(...children, overlay);
        return original(...next);
      }
      return original(...args);
    });

    api.logger.info("Floating Circle loaded");
  }

  function stop() {
    if (typeof unpatch === "function") {
      try { unpatch(); } catch (_) {}
    }
    unpatch = null;
    injected = false;
    React = null;
    Native = null;
    api = null;
  }

  return { start, stop };
})();
