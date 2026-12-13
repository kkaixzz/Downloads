(() => {
  "use strict";

  const api = globalThis.enmity;
  const NAME = "Floating Circle";
  const VERSION = "1.2.0";

  let React = null;
  let Native = null;
  let unpatch = null;
  let active = false;
  let mounted = false;
  let originalCreateElement = null;

  function getStyle(style) {
    if (!style) return {};
    if (Array.isArray(style)) {
      return Object.assign({}, ...style.map(getStyle));
    }
    return style;
  }

  function FloatingCircle() {
    const diameter = 58;
    const dimensions = Native.Dimensions.get("window");
    const initialPosition = {
      x: Math.max(8, dimensions.width - diameter - 18),
      y: Math.max(100, Math.round(dimensions.height * 0.5))
    };

    const positionState = React.useState(initialPosition);
    const position = positionState[0];
    const setPosition = positionState[1];
    const startPosition = React.useRef(position);

    const panResponder = React.useMemo(() => {
      const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

      return Native.PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,

        onPanResponderGrant: () => {
          startPosition.current = position;
        },

        onPanResponderMove: (_event, gesture) => {
          const windowSize = Native.Dimensions.get("window");

          setPosition({
            x: clamp(startPosition.current.x + gesture.dx, 0, windowSize.width - diameter),
            y: clamp(startPosition.current.y + gesture.dy, 0, windowSize.height - diameter)
          });
        },

        onPanResponderRelease: (_event, gesture) => {
          const windowSize = Native.Dimensions.get("window");

          setPosition({
            x: clamp(startPosition.current.x + gesture.dx, 0, windowSize.width - diameter),
            y: clamp(startPosition.current.y + gesture.dy, 0, windowSize.height - diameter)
          });
        },

        onPanResponderTerminationRequest: () => false
      });
    }, [position]);

    return React.createElement(Native.View, Object.assign(
      {},
      panResponder.panHandlers,
      {
        pointerEvents: "auto",
        collapsable: false,
        accessible: false,
        style: {
          position: "absolute",
          left: position.x,
          top: position.y,
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: "#202124",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.35)",
          zIndex: 999999,
          elevation: 999999
        }
      }
    ));
  }

  function isAppRoot(type, props) {
    if (!Native || type !== Native.View || !props) return false;

    const style = getStyle(props.style);

    return style.flex === 1 &&
      style.position !== "absolute" &&
      props.pointerEvents !== "none";
  }

  function onStart() {
    if (!api || !api.plugins || !api.patcher) {
      throw new Error("Floating Circle requires Distra's Enmity plugin API.");
    }

    React = api.modules && api.modules.common && api.modules.common.React;
    Native = api.modules && api.modules.common && api.modules.common.ReactNative;

    if (!React || !Native || !Native.View || !Native.PanResponder) {
      throw new Error("Floating Circle could not access React Native.");
    }

    originalCreateElement = React.createElement.bind(React);
    active = true;
    mounted = false;

    unpatch = api.patcher.instead(
      NAME,
      React,
      "createElement",
      (_this, args, original) => {
        if (!active || mounted || !Array.isArray(args) || !isAppRoot(args[0], args[1])) {
          return original(...args);
        }

        mounted = true;

        const nextArgs = args.slice();
        const children = nextArgs.slice(2);

        const overlay = originalCreateElement(
          Native.View,
          {
            key: "floating-circle-overlay",
            pointerEvents: "box-none",
            collapsable: false,
            style: {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 999999,
              elevation: 999999
            }
          },
          originalCreateElement(FloatingCircle, { key: "floating-circle" })
        );

        nextArgs.length = 2;
        nextArgs.push(...children, overlay);

        return original(...nextArgs);
      }
    );

    if (api.logger && api.logger.log) {
      api.logger.log("Floating Circle enabled");
    }
  }

  function onStop() {
    active = false;

    if (typeof unpatch === "function") {
      try {
        unpatch();
      } catch (_) {}
    }

    unpatch = null;
    mounted = false;
    originalCreateElement = null;
    React = null;
    Native = null;
  }

  api.plugins.registerPlugin({
    name: NAME,
    version: VERSION,
    description: "Displays one blank draggable circle on screen.",
    authors: [{ name: "Kkaixzz" }],
    onStart: onStart,
    onStop: onStop
  });
})();