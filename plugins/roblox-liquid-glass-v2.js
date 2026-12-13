(() => {
    const { patcher, metro, ui, logger } = vendetta;
    const { React, ReactNative } = metro.common;
    const { StyleSheet, ScrollView } = ReactNative;
    const { showToast } = ui.toasts;
    const store = { roundSurfaces: true, glassEdges: true, keepPills: true };

    const RADIUS_KEYS = [
        "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
        "borderBottomLeftRadius", "borderBottomRightRadius",
        "borderTopStartRadius", "borderTopEndRadius",
        "borderBottomStartRadius", "borderBottomEndRadius"
    ];
    const STYLE_PROPS = [
        "style", "containerStyle", "contentContainerStyle",
        "wrapperStyle", "imageStyle", "maskStyle"
    ];
    const CIRCLE_LIMIT = 100;
    const DEFAULTS_VERSION = 1;

    if (store.defaultsVersion !== DEFAULTS_VERSION) {
        store.roundSurfaces = store.roundSurfaces !== false;
        store.glassEdges = store.glassEdges !== false;
        store.keepPills = store.keepPills !== false;
        store.defaultsVersion = DEFAULTS_VERSION;
    }

    let unpatches = [];
    let undo = [];
    let styleCache = new WeakMap();

    function rememberSet(object, key, value) {
        try {
            undo.push([object, key, object[key]]);
            object[key] = value;
        } catch (_) {}
    }

    function polishStyle(style) {
        if (!style || typeof style !== "object") return style;
        const cached = styleCache.get(style);
        if (cached) return cached;

        if (Array.isArray(style)) {
            let changed = false;
            const next = style.map(item => {
                const result = polishStyle(item);
                if (result !== item) changed = true;
                return result;
            });
            const result = changed ? next : style;
            styleCache.set(style, result);
            return result;
        }

        let next = null;
        const edit = () => {
            if (!next) next = { ...style };
            return next;
        };

        if (store.roundSurfaces) {
            for (const key of RADIUS_KEYS) {
                const value = style[key];
                if (typeof value !== "number" || value <= 0 || (store.keepPills && value >= CIRCLE_LIMIT)) continue;
                const polished = Math.max(10, Math.min(18, value));
                if (polished !== value) edit()[key] = polished;
            }
        }

        if (store.glassEdges && typeof style.backgroundColor === "string") {
            const bg = style.backgroundColor.toLowerCase();
            if (bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") {
                const target = edit();
                if (target.borderWidth == null || target.borderWidth < 1) target.borderWidth = 1;
                if (!target.borderColor) target.borderColor = "rgba(255,255,255,0.12)";
            }
        }

        const result = next || style;
        styleCache.set(style, result);
        return result;
    }

    function polishProps(args) {
        const props = args[1];
        if (!props || typeof props !== "object") return args;
        let next = props;
        for (const key of STYLE_PROPS) {
            const value = props[key];
            if (!value || typeof value !== "object") continue;
            const polished = polishStyle(value);
            if (polished !== value) {
                if (next === props) next = { ...props };
                next[key] = polished;
            }
        }
        if (next !== props) args[1] = next;
        return args;
    }

    function sweep(value, depth, seen) {
        if (!value || typeof value !== "object" || depth > 5 || seen.has(value)) return;
        seen.add(value);
        if (Array.isArray(value)) {
            for (const item of value) sweep(item, depth + 1, seen);
            return;
        }
        let keys;
        try { keys = Object.keys(value); } catch (_) { return; }
        for (const key of keys) {
            let child;
            try { child = value[key]; } catch (_) { continue; }
            if (RADIUS_KEYS.includes(key) && store.roundSurfaces &&
                typeof child === "number" && child > 0 && (!store.keepPills || child < CIRCLE_LIMIT)) {
                const polished = Math.max(10, Math.min(18, child));
                if (polished !== child) rememberSet(value, key, polished);
            } else if (child && typeof child === "object") {
                sweep(child, depth + 1, seen);
            }
        }
    }

    function sweepLoadedModules() {
        const modules = metro.modules || {};
        const seen = new WeakSet();
        for (const id in modules) {
            const mod = modules[id];
            if (!mod || !mod.isInitialized || mod.hasError) continue;
            try {
                const exports = mod.publicModule && mod.publicModule.exports;
                if (exports && typeof exports === "object") sweep(exports, 0, seen);
            } catch (_) {}
        }
    }

    function apply() {
        styleCache = new WeakMap();
        sweepLoadedModules();

        if (StyleSheet && typeof StyleSheet.create === "function") {
            unpatches.push(patcher.after("create", StyleSheet, (_args, styles) => {
                try { sweep(styles, 0, new WeakSet()); } catch (error) {
                    logger.warn("Roblox UI style sweep skipped", error);
                }
                return styles;
            }));
        }

        const patched = new Map();
        for (const name of ["jsx", "jsxs", "jsxDEV"]) {
            let modules = [];
            try { modules = metro.findByPropsAll(name) || []; } catch (_) {}
            for (const mod of modules) {
                if (!mod || typeof mod[name] !== "function") continue;
                let names = patched.get(mod);
                if (!names) patched.set(mod, names = new Set());
                if (names.has(name)) continue;
                names.add(name);
                unpatches.push(patcher.instead(name, mod, (args, original) =>
                    original(...polishProps(args))
                ));
            }
        }

        if (React && typeof React.createElement === "function") {
            unpatches.push(patcher.instead("createElement", React, (args, original) =>
                original(...polishProps(args))
            ));
        }
        logger.log("Roblox Liquid Glass UI polish enabled");
    }

    function revert() {
        for (const unpatch of unpatches.splice(0)) {
            try { unpatch(); } catch (_) {}
        }
        for (let i = undo.length - 1; i >= 0; i--) {
            const [object, key, value] = undo[i];
            try { object[key] = value; } catch (_) {}
        }
        undo = [];
        styleCache = new WeakMap();
    }

    function reapply() {
        revert();
        apply();
    }

    function Settings() {
        const { FormSwitchRow, FormRow, FormDivider } = ui.components.Forms;
        const [, forceUpdate] = React.useState(0);
        const toggle = (key, label) => value => {
            store[key] = value;
            forceUpdate(n => n + 1);
            reapply();
            showToast(label);
        };

        return React.createElement(
            ScrollView,
            null,
            React.createElement(FormSwitchRow, {
                label: "Roblox-style rounded surfaces",
                subLabel: "Smooths existing panel, card and button corners while keeping circular avatars and pills intact.",
                value: store.roundSurfaces,
                onValueChange: toggle("roundSurfaces", "Corner styling updated")
            }),
            React.createElement(FormDivider, null),
            React.createElement(FormSwitchRow, {
                label: "Liquid Glass edge highlights",
                subLabel: "Adds a subtle translucent-looking edge to colored surfaces. Actual backdrop blur is controlled by the app and theme.",
                value: store.glassEdges,
                onValueChange: toggle("glassEdges", "Glass edge styling updated")
            }),
            React.createElement(FormDivider, null),
            React.createElement(FormSwitchRow, {
                label: "Preserve circles and pills",
                subLabel: "Keeps large avatar, badge and pill radii unchanged.",
                value: store.keepPills,
                onValueChange: value => {
                    store.keepPills = value;
                    forceUpdate(n => n + 1);
                    reapply();
                    showToast("Circle preservation preference updated");
                }
            }),
            React.createElement(FormDivider, null),
            React.createElement(FormRow, {
                label: "Reapply UI polish",
                subLabel: "Re-scan loaded screens after changing themes or navigating.",
                onPress: () => {
                    reapply();
                    showToast("Roblox UI polish reapplied");
                }
            })
        );
    }

    return {
        onLoad() { apply(); },
        onUnload() { revert(); },
        settings: Settings
    };
})()