(() => {
  "use strict";
  const api=globalThis.enmity, NAME="Client Profile Badges", VERSION="2.0.0";
  const DEFAULTS={assignments:[],enabled:true};
  let store=null, unpatch=null, active=false, React=null, Native=null, originalCreateElement=null;
  function read(key,fallback){try{return store?store.get(key,fallback):fallback}catch(_){return fallback}}
  function write(key,value){try{if(store)store.set(key,value)}catch(_){}}
  function assignments(){const a=read("assignments",[]);return Array.isArray(a)?a:[]}
  function getUserId(p){
    if(!p)return null;
    const candidates=[p.user,p.profile,p.displayProfile,p.member,p.author,p.message&&p.message.author,p.userInfo];
    for(const u of candidates)if(u&&(u.id||u.userId))return String(u.id||u.userId);
    for(const k of ["userId","user_id","targetUserId"])if(p[k])return String(p[k]);
    return null;
  }
  function badgesFor(id){
    if(!id||!read("enabled",true))return [];
    return assignments().filter(x=>x&&String(x.userId)===String(id)&&x.label).slice(0,10);
  }
  function badgeView(id){
    const list=badgesFor(id), h=originalCreateElement, View=Native&&Native.View, Text=Native&&Native.Text;
    if(!list.length||!View||!Text)return null;
    return h(View,{key:"client-profile-badges",style:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",marginTop:7,marginBottom:5,gap:5}},
      ...list.map((b,i)=>h(View,{key:String(i),style:{flexDirection:"row",alignItems:"center",paddingHorizontal:9,paddingVertical:5,borderRadius:999,backgroundColor:/^#[0-9a-f]{6}$/i.test(b.color||"")?b.color:"#5865F2",borderWidth:1,borderColor:"rgba(255,255,255,0.22)"}},
        h(Text,{style:{color:"#fff",fontSize:11,fontWeight:"800"}},(b.icon?String(b.icon).slice(0,3)+" ":"")+String(b.label).slice(0,22))
      ))
    );
  }
  function isProfile(type,props){
    const n=String(type&&(type.displayName||type.name||type.render&&type.render.displayName)||"").toLowerCase();
    return /profile|userpopout|usercard|membercard/.test(n)||!!(props&&(props.user||props.profile||props.displayProfile||props.userInfo));
  }
  function onStart(){
    if(!api||!api.plugins||!api.patcher||typeof api.patcher.instead!=="function")throw new Error("Requires Distra's Enmity-compatible plugin API.");
    React=api.modules&&api.modules.common&&api.modules.common.React;
    Native=api.modules&&api.modules.common&&api.modules.common.ReactNative;
    if(!React||!Native)throw new Error("Distra React modules unavailable.");
    store=api.settings&&api.settings.create?api.settings.create(NAME):store;
    originalCreateElement=React.createElement.bind(React);active=true;
    unpatch=api.patcher.instead(NAME,React,"createElement",(_this,args,original)=>{
      if(!active||!Array.isArray(args)||!isProfile(args[0],args[1]))return original(...args);
      const type=args[0], props=args[1]||{}, id=getUserId(props), extra=badgeView(id);
      if(!extra)return original(...args);
      const Wrapped=function ClientBadgedProfile(p){
        const rendered=originalCreateElement(type,p);
        return originalCreateElement(React.Fragment,null,rendered,extra);
      };
      Wrapped.displayName="ClientBadgedProfile";
      const next=args.slice();next[0]=Wrapped;return original(...next);
    });
  }
  function onStop(){active=false;if(typeof unpatch==="function"){try{unpatch()}catch(_){}unpatch=null}}
  function getSettingsPanel({settings}){
    store=settings||store;
    const R=api.modules.common.React,N=api.modules.common.ReactNative,h=R.createElement;
    const View=N.View,Text=N.Text,Input=N.TextInput,Scroll=N.ScrollView,Press=N.Pressable,Switch=N.Switch;
    function Manager(){
      const [id,setId]=R.useState(""),[label,setLabel]=R.useState(""),[icon,setIcon]=R.useState("✦"),[color,setColor]=R.useState("#5865F2");
      const [items,setItems]=R.useState(assignments()),[enabled,setEnabled]=R.useState(read("enabled",true));
      function save(next){setItems(next);write("assignments",next)}
      const field={color:"#f5f5f5",backgroundColor:"#111",borderWidth:1,borderColor:"#292929",borderRadius:10,padding:11,marginTop:8,fontSize:13};
      function input(value,change,placeholder){return h(Input,{value,onChangeText:change,placeholder,placeholderTextColor:"#777",autoCapitalize:"none",style:field})}
      function add(){
        const uid=id.trim(),name=label.trim();
        if(!/^\d{5,25}$/.test(uid)||!name)return;
        save(items.concat([{userId:uid,label:name.slice(0,22),icon:icon.trim().slice(0,3),color:/^#[0-9a-f]{6}$/i.test(color)?color:"#5865F2"}]));
        setLabel("");
      }
      return h(Scroll,{style:{flex:1,backgroundColor:"#000"},contentContainerStyle:{padding:15,paddingBottom:32}},
        h(View,{style:{padding:17,backgroundColor:"#080808",borderRadius:16,borderWidth:1,borderColor:"#242424",marginBottom:14}},
          h(Text,{style:{color:"#fff",fontSize:20,fontWeight:"900"}},"PROFILE BADGES"),
          h(Text,{style:{color:"#999",fontSize:12,marginTop:5,lineHeight:17}},"Create local profile labels by Discord user ID. These are cosmetic and only appear on your client.")
        ),
        h(View,{style:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:13,backgroundColor:"#090909",borderRadius:12,borderWidth:1,borderColor:"#222"}},
          h(View,{style:{flex:1}},h(Text,{style:{color:"#eee",fontWeight:"700"}},"Enable badge display"),h(Text,{style:{color:"#888",fontSize:11,marginTop:3}},"Turn profile badge rendering on or off.")),
          h(Switch,{value:enabled,onValueChange:v=>{setEnabled(v);write("enabled",v)}})
        ),
        h(View,{style:{padding:14,backgroundColor:"#090909",borderRadius:13,borderWidth:1,borderColor:"#222",marginTop:12}},
          h(Text,{style:{color:"#eee",fontWeight:"800",fontSize:15}},"Create badge"),
          input(id,setId,"Discord user ID (numbers only)"),
          input(label,setLabel,"Badge label"),
          h(View,{style:{flexDirection:"row",gap:8}},h(View,{style:{flex:1}},input(icon,setIcon,"Icon")),h(View,{style:{flex:1}},input(color,setColor,"Hex color e.g. #5865F2"))),
          h(View,{style:{marginTop:10,padding:9,alignSelf:"flex-start",borderRadius:999,backgroundColor:/^#[0-9a-f]{6}$/i.test(color)?color:"#5865F2"}},h(Text,{style:{color:"#fff",fontWeight:"800",fontSize:11}},(icon?icon+" ":"")+(label||"Preview badge"))),
          h(Press,{onPress:add,style:{marginTop:12,backgroundColor:"#c5c9d1",padding:12,borderRadius:10,alignItems:"center"}},h(Text,{style:{color:"#000",fontWeight:"900"}},"Save badge"))
        ),
        h(Text,{style:{color:"#eee",fontWeight:"800",marginTop:18,marginBottom:8}},"Saved badges · "+items.length),
        ...items.map((b,i)=>h(View,{key:String(i),style:{flexDirection:"row",alignItems:"center",padding:11,backgroundColor:"#090909",borderRadius:11,borderWidth:1,borderColor:"#222",marginBottom:7}},
          h(View,{style:{backgroundColor:b.color,paddingHorizontal:9,paddingVertical:6,borderRadius:999}},h(Text,{style:{color:"#fff",fontSize:11,fontWeight:"800"}},(b.icon?b.icon+" ":"")+b.label)),
          h(View,{style:{flex:1,marginLeft:9}},h(Text,{style:{color:"#888",fontSize:10}},"ID "+b.userId)),
          h(Press,{onPress:()=>save(items.filter((_,n)=>n!==i)),style:{padding:8,backgroundColor:"#251416",borderRadius:8}},h(Text,{style:{color:"#ffb9bd",fontWeight:"800"}},"Delete"))
        )),
        h(Text,{style:{color:"#777",fontSize:10,lineHeight:15,marginTop:10}},"If a badge saves but does not appear on a profile, your Distra build may expose different profile components or user props. This plugin cannot create official Discord badges or show labels to other people.")
      )
    }
    return h(Manager);
  }
  api.plugins.registerPlugin({name:NAME,version:VERSION,description:"Manage local custom badges on Discord profiles.",authors:[{name:"Kkaixzz"}],onStart,onStop,getSettingsPanel});
})();