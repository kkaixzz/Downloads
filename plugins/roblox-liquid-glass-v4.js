(() => {
  "use strict";
  const api = globalThis.enmity;
  const NAME = "OLDV0";
  const VERSION = "5.0.0";
  const DEFAULTS = {
    oledBlack:true, graphiteLayers:true, silverEdges:true, roundedCorners:true,
    pillButtons:false, compactLayout:false, softButtons:true, softCards:true,
    glassEdges:true, subtleShadows:true, hideShadows:false, thinDividers:true,
    roundAvatars:true, roundImages:false, roundInputs:true, roundModals:true,
    mutedSeparators:true, tightLists:false, brightText:false, transparentHeaders:false
  };
  let settingsStore=null, unpatch=null, active=false;
  const groups = [
    ["OLED & surfaces",[
      ["oledBlack","True OLED black","Dark surfaces become pure black."],
      ["graphiteLayers","Graphite layers","Cards and panels use deep graphite."],
      ["silverEdges","Silver outlines","Adds restrained silver borders."],
      ["transparentHeaders","Transparent headers","Removes solid header fills where possible."]
    ]],
    ["Shape & glass",[
      ["roundedCorners","Rounded corners","Softens existing component corners."],
      ["pillButtons","Pill buttons","Makes button corners fully rounded."],
      ["softButtons","Soft buttons","Applies a softer radius to buttons."],
      ["softCards","Soft cards","Applies a consistent radius to cards."],
      ["glassEdges","Liquid Glass edges","Adds subtle translucent-looking outlines."],
      ["roundModals","Rounded modals","Rounds modal and sheet containers."]
    ]],
    ["Layout",[
      ["compactLayout","Compact layout","Reduces excessive padding."],
      ["tightLists","Tighter lists","Reduces vertical spacing in list rows."],
      ["thinDividers","Thin dividers","Keeps separators to a fine 1px line."],
      ["mutedSeparators","Muted separators","Uses low-contrast separator colors."]
    ]],
    ["Details",[
      ["roundAvatars","Circular avatars","Makes avatar containers circular."],
      ["roundImages","Rounded images","Rounds image corners."],
      ["roundInputs","Rounded inputs","Rounds text fields."],
      ["subtleShadows","Subtle shadows","Adds restrained depth to elevated surfaces."],
      ["hideShadows","Remove heavy shadows","Removes existing heavy shadows."],
      ["brightText","Brighter text","Improves text contrast where text styles are detected."]
    ]]
  ];
  function get(key){try{return settingsStore?settingsStore.get(key,DEFAULTS[key]):DEFAULTS[key]}catch(_){return DEFAULTS[key]}}
  function set(key,value){try{if(settingsStore)settingsStore.set(key,value)}catch(_){}}
  function flatten(style){
    if(Array.isArray(style)) return Object.assign({},...style.map(x=>x&&typeof x==="object"?flatten(x):{}));
    return style&&typeof style==="object"?style:{};
  }
  function transform(style,kind){
    if(!style||typeof style!=="object")return style;
    if(Array.isArray(style)){
      let changed=false;const out=style.map(x=>{const y=transform(x,kind);if(y!==x)changed=true;return y});
      return changed?out:style;
    }
    const s=flatten(style), out={...s};let changed=false;
    const put=(k,v)=>{if(out[k]!==v){out[k]=v;changed=true}};
    const has=(key)=>get(key);
    const card=/card|panel|container|surface|sheet|modal|popout|message|channel/i.test(kind);
    const button=/button|pressable|action/i.test(kind);
    const avatar=/avatar/i.test(kind), image=/image|thumbnail|media/i.test(kind);
    const input=/input|textinput|searchbar/i.test(kind);
    const header=/header|toolbar|topbar/i.test(kind);
    if(has("oledBlack") && typeof s.backgroundColor==="string" && s.backgroundColor!=="transparent") put("backgroundColor","#000000");
    else if(has("graphiteLayers") && card && typeof s.backgroundColor==="string" && s.backgroundColor!=="transparent") put("backgroundColor","#070707");
    if(has("transparentHeaders") && header && s.backgroundColor) put("backgroundColor","transparent");
    if(has("roundedCorners")) for(const k of ["borderRadius","borderTopLeftRadius","borderTopRightRadius","borderBottomLeftRadius","borderBottomRightRadius"]) if(typeof s[k]==="number"&&s[k]>0)put(k,Math.min(18,Math.max(10,s[k])));
    if(has("softCards")&&card)put("borderRadius",16);
    if(has("roundModals")&&/modal|sheet|popout/i.test(kind))put("borderRadius",20);
    if(has("softButtons")&&button)put("borderRadius",13);
    if(has("pillButtons")&&button)put("borderRadius",999);
    if(has("roundAvatars")&&avatar)put("borderRadius",999);
    if(has("roundImages")&&image)put("borderRadius",12);
    if(has("roundInputs")&&input)put("borderRadius",12);
    if(has("silverEdges")&&s.backgroundColor&&s.backgroundColor!=="transparent"){put("borderWidth",Math.max(1,Number(s.borderWidth)||0));put("borderColor","rgba(210,215,225,0.18)")}
    if(has("glassEdges")&&s.backgroundColor&&s.backgroundColor!=="transparent")put("borderColor","rgba(235,238,245,0.12)");
    if(has("compactLayout"))for(const k of ["padding","paddingHorizontal","paddingVertical","paddingTop","paddingBottom"])if(typeof s[k]==="number"&&s[k]>10)put(k,Math.max(6,Math.round(s[k]*0.82)));
    if(has("tightLists")&&/list|row|item|cell/i.test(kind))for(const k of ["marginVertical","paddingVertical"])if(typeof s[k]==="number"&&s[k]>4)put(k,Math.max(2,Math.round(s[k]*0.75)));
    if(has("thinDividers"))for(const k of ["borderBottomWidth","borderTopWidth"])if(typeof s[k]==="number"&&s[k]>1)put(k,1);
    if(has("mutedSeparators"))for(const k of ["borderColor","borderBottomColor","borderTopColor"])if(typeof s[k]==="string")put(k,"rgba(255,255,255,0.09)");
    if(has("subtleShadows")){if(typeof s.elevation==="number"&&s.elevation>0)put("elevation",2);if(typeof s.shadowOpacity==="number"&&s.shadowOpacity>0.2)put("shadowOpacity",0.16)}
    if(has("hideShadows")){if(s.elevation)put("elevation",0);if(s.shadowOpacity)put("shadowOpacity",0)}
    if(has("brightText")&&/text|label/i.test(kind)&&typeof s.color==="string")put("color","#eeeeee");
    return changed?out:style;
  }
  function patchArgs(args){
    if(!Array.isArray(args)||!args.length)return args;
    const type=args[0], props=args[1];
    const kind=String(type&&(type.displayName||type.name)||"");
    if(!props||typeof props!=="object")return args;
    const keys=["style","containerStyle","contentContainerStyle","wrapperStyle","imageStyle","maskStyle"];
    let next=null;
    for(const key of keys)if(props[key]&&typeof props[key]==="object"){
      const value=transform(props[key],kind);
      if(value!==props[key]){if(!next)next={...props};next[key]=value}
    }
    if(!next)return args;
    const result=args.slice();result[1]=next;return result;
  }
  function onStart(){
    if(!api||!api.plugins||!api.patcher||typeof api.patcher.instead!=="function")throw new Error("OLDV0 requires the Distra Enmity-compatible plugin API.");
    const React=api.modules&&api.modules.common&&api.modules.common.React;
    if(!React||typeof React.createElement!=="function")throw new Error("Distra React module unavailable.");
    settingsStore=api.settings&&api.settings.create?api.settings.create(NAME):settingsStore;
    active=true;
    unpatch=api.patcher.instead(NAME,React,"createElement",(_this,args,original)=>active?original(...patchArgs(args)):original(...args));
  }
  function onStop(){active=false;if(typeof unpatch==="function"){try{unpatch()}catch(_){}unpatch=null}}
  function getSettingsPanel({settings}){
    settingsStore=settings||settingsStore;
    const R=api.modules.common.React,N=api.modules.common.ReactNative,h=R.createElement;
    const View=N.View,Text=N.Text,ScrollView=N.ScrollView,Switch=N.Switch,Pressable=N.Pressable;
    function Row({id,title,detail}){
      const [value,setValue]=R.useState(get(id));
      return h(View,{style:{flexDirection:"row",alignItems:"center",paddingVertical:12,paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:"#191919"}},
        h(View,{style:{flex:1,paddingRight:12}},h(Text,{style:{color:"#f2f2f2",fontSize:14,fontWeight:"600"}},title),h(Text,{style:{color:"#858585",fontSize:11,marginTop:3}},detail)),
        h(Switch,{value,onValueChange:v=>{setValue(v);set(id,v)},trackColor:{false:"#303030",true:"#aeb4c0"},thumbColor:"#fff"})
      )
    }
    function Section({title,items}){
      return h(View,{style:{marginBottom:17}},h(Text,{style:{color:"#aeb4c0",fontSize:11,fontWeight:"800",letterSpacing:1,marginBottom:8}},title.toUpperCase()),
        h(View,{style:{backgroundColor:"#080808",borderRadius:15,borderWidth:1,borderColor:"#202020",overflow:"hidden"}},
          ...items.map(([id,name,desc])=>h(Row,{key:id,id,title:name,detail:desc})))
      )
    }
    return h(ScrollView,{style:{flex:1,backgroundColor:"#000"},contentContainerStyle:{padding:15,paddingBottom:32}},
      h(View,{style:{padding:18,backgroundColor:"#070707",borderRadius:19,borderWidth:1,borderColor:"#292929",marginBottom:18}},
        h(Text,{style:{color:"#fff",fontSize:23,fontWeight:"900",letterSpacing:2}},"OLDV0"),
        h(Text,{style:{color:"#999",fontSize:11,marginTop:5}},"V5.0  •  20 LIVE STYLE CONTROLS"),
        h(Text,{style:{color:"#aaa",fontSize:12,marginTop:10,lineHeight:18}},"A restrained OLED-black finish with graphite depth and silver detailing. Changes apply as Discord components render.")
      ),
      ...groups.map(([title,items])=>h(Section,{key:title,title,items})),
      h(Pressable,{onPress:()=>{Object.keys(DEFAULTS).forEach(k=>set(k,DEFAULTS[k]));},style:{padding:14,backgroundColor:"#111",borderRadius:12,borderWidth:1,borderColor:"#292929",alignItems:"center"}},
        h(Text,{style:{color:"#eee",fontWeight:"700"}},"Reset all 20 settings")),
      h(Text,{style:{color:"#686868",fontSize:10,lineHeight:15,marginTop:12}},"Style changes depend on the component styles exposed by your Distra build. This is a client-side visual plugin, not a replacement for Discord's theme engine.")
    )
  }
  api.plugins.registerPlugin({name:NAME,version:VERSION,description:"20-control OLED-black and graphite visual enhancement for Discord.",authors:[{name:"Kkaixzz"}],onStart,onStop,getSettingsPanel});
})();