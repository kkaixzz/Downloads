(definePlugin => {
  "use strict";

  const BADGE_GROUPS = [
    {name:"Discord",badges:[
      {code:"a",name:"Discord Staff",icon:"5e74e9b61934fc1f67c65515d1f7e60d"},
      {code:"b",name:"Partnered Server Owner",icon:"3f9748e53446a137a052f3454e2de41e"},
      {code:"c",name:"Moderator Programs Alumni",icon:"fee1624003e2fee35cb398e125dc479b"},
      {code:"h",name:"Discord Bug Hunter",icon:"2717692c7dca7289b35297368a940dd0"},
      {code:"i",name:"Discord Bug Hunter Level 2",icon:"848f79194d4be5ff5f81505cbd0ce1e6"},
      {code:"j",name:"Early Verified Bot Developer",icon:"6df5892e0f35b051f8b61eace34f4967"},
      {code:"l",name:"Active Developer",icon:"6bdc42827a38498929a4920da12695d9"},
      {code:"k",name:"Early Supporter",icon:"7060786766c9c840eb3019e725d2b358"},
      {code:"E",name:"Legacy Username",icon:"6de6d34650760ba5551a79732e98ed60"},
      {code:"F",name:"Completed a Quest",icon:"7d9ae358c8c5e118768335dbe68b4fb8"},
      {code:"G",name:"Orb Profile Badge",icon:"83d8a1eb09a8d64e59233eec5d4d5c2d"}
    ]},
    {name:"HypeSquad",badges:[
      {code:"d",name:"HypeSquad Events",icon:"bf01d1073931f921909045f3a39fd264"},
      {code:"e",name:"HypeSquad Bravery",icon:"8a88d63823d8a71cd5e390baa45efa02"},
      {code:"f",name:"HypeSquad Brilliance",icon:"011940fd013da3f7fb926e4a1cd2e618"},
      {code:"g",name:"HypeSquad Balance",icon:"3aa41de486fa12454c3761e8e223442e"}
    ]},
    {name:"Nitro",badges:[
      {code:"m",name:"Nitro",icon:"2ba85e8026a8614b640c2837bcdfe21b"},
      {code:"n",name:"Nitro Bronze",icon:"4f33c4a9c64ce221936bd256c356f91f"},
      {code:"o",name:"Nitro Silver",icon:"4514fab914bdbfb4ad2fa23df76121a6"},
      {code:"p",name:"Nitro Gold",icon:"2895086c18d5531d499862e41d1155a6"},
      {code:"q",name:"Nitro Platinum",icon:"0334688279c8359120922938dcb1d6f8"},
      {code:"r",name:"Nitro Diamond",icon:"0d61871f72bb9a33a7ae568c1fb4f20a"},
      {code:"s",name:"Nitro Emerald",icon:"11e2d339068b55d3a506cff34d3780f3"},
      {code:"t",name:"Nitro Ruby",icon:"cd5e2cfd9d7f27a8cdcd3e8a8d5dc9f4"},
      {code:"u",name:"Nitro Opal",icon:"5b154df19c53dce2af92c9b61e6be5e2"}
    ]},
    {name:"Server Boosting",badges:[
      {code:"v",name:"Server Booster 1 Month",icon:"51040c70d4f20a921ad6674ff86fc95c"},
      {code:"w",name:"Server Booster 2 Months",icon:"0e4080d1d333bc7ad29ef6528b6f2fb7"},
      {code:"x",name:"Server Booster 3 Months",icon:"72bed924410c304dbe3d00a6e593ff59"},
      {code:"y",name:"Server Booster 6 Months",icon:"df199d2050d3ed4ebf84d64ae83989f8"},
      {code:"z",name:"Server Booster 9 Months",icon:"996b3e870e8a22ce519b3a50e6bdd52f"},
      {code:"A",name:"Server Booster 1 Year",icon:"991c9f39ee33d7537d9f408c3e53141e"},
      {code:"B",name:"Server Booster 15 Months",icon:"cb3ae83c15e970e8f3d410bc62cb8b99"},
      {code:"C",name:"Server Booster 18 Months",icon:"7142225d31238f6387d9f09efaa02759"},
      {code:"D",name:"Server Booster 2 Years",icon:"ec92202290b48d0879b7413d2dde3bab"}
    ]},
    {name:"Apps",badges:[
      {code:"H",name:"Supports Commands",icon:"6f9e37f9029ff57aef81db857890005e"},
      {code:"I",name:"Uses AutoMod",icon:"f2459b691ac7453ed6039bbcfaccbfcd"}
    ]}
  ];
  const ALL_BADGES = BADGE_GROUPS.flatMap(group=>group.badges);
  const BY_CODE = new Map(ALL_BADGES.map(badge=>[badge.code,badge]));
  const PREFIX = "distra-fake-badge-";
  const BIO_LIMIT = 190;
  let pluginApi = null;
  let badgeHookAvailable = false;
  const ICON_BASE = "https://cdn.discordapp.com/badge-icons/";
  const toTags = value => Array.from(value,char=>String.fromCodePoint(char.charCodeAt(0)+0xE0000)).join("");
  const OPEN = toTags("{DB:");
  const CLOSE = toTags("}");
  const badgeName = badge => badge.name + " (fake, self-assigned with Distra)";
  const badgeUrl = badge => ICON_BASE + badge.icon + ".png";

  function stripPayload(bio) {
    const start = bio.lastIndexOf(OPEN);
    if (start < 0) return bio;
    const end = bio.indexOf(CLOSE,start + OPEN.length);
    return end < 0 ? bio : bio.slice(0,start) + bio.slice(end + CLOSE.length);
  }
  function decode(bio) {
    if (typeof bio !== "string") return [];
    const start = bio.lastIndexOf(OPEN);
    if (start < 0) return [];
    const end = bio.indexOf(CLOSE,start + OPEN.length);
    if (end < 0) return [];
    const encoded = bio.slice(start + OPEN.length,end);
    const codes = Array.from(encoded,tag=>{
      const point=tag.codePointAt(0);
      return point>=0xE0000 && point<=0xE007F ? String.fromCharCode(point-0xE0000) : "";
    }).join("");
    return [...new Set(Array.from(codes))].map(code=>BY_CODE.get(code)).filter(Boolean);
  }
  function encode(bio,badges) {
    const payload = badges.length ? OPEN + toTags(badges.map(b=>b.code).join("")) + CLOSE : "";
    return stripPayload(bio) + payload;
  }
  const codes = badges => badges.map(b=>b.code).join("");
  const timeout = ms => new Promise((_,reject)=>setTimeout(()=>reject(new Error("Request timed out")),ms));

  return definePlugin({
    async start(api) {
      pluginApi = api;
      this.profileStore = api.metro.findByStoreName("UserProfileStore");
      const useBadgesModule = api.metro.findByName("useBadges",false);
      if (!useBadgesModule || typeof useBadgesModule.default !== "function") {
        api.logger.warn("Discord useBadges hook was not found; fake badges cannot be rendered on profiles on this build.");
        badgeHookAvailable = false;
        return;
      }
      badgeHookAvailable = true;
      api.patcher.after("default",useBadgesModule,([user],originalBadges)=>{
        if (!Array.isArray(originalBadges)) return;
        const userId = user && (user.userId || user.id);
        const profile = userId && this.profileStore && this.profileStore.getUserProfile && this.profileStore.getUserProfile(String(userId));
        const fakes = decode(profile && profile.bio).map(badge=>({
          id:PREFIX+badge.code,
          description:badgeName(badge),
          icon:badge.icon
        })).filter(badge=>!originalBadges.some(existing=>existing && existing.id===badge.id));
        return fakes.length ? [...originalBadges,...fakes] : undefined;
      });
      api.logger.info("Fake Badges started using Distra's native profile badge hook.");
    },
    stop() {
      badgeHookAvailable = false;
    },
    SettingsComponent: function FakeBadgesSettings() {
      const api = pluginApi;
      const React = api.common.React;
      const RN = api.common.ReactNative;
      const h = React.createElement;
      const {View,Text,ScrollView,Image,Pressable,ActivityIndicator,TextInput} = RN;
      const userStore = api.metro.findByStoreName("UserStore");
      const user = userStore && userStore.getCurrentUser && userStore.getCurrentUser();
      const userId = user && (user.id || user.userId);
      const [bio,setBio] = React.useState(null);
      const [draft,setDraft] = React.useState(null);
      const [loading,setLoading] = React.useState(true);
      const [saving,setSaving] = React.useState(false);
      const [error,setError] = React.useState("");
      const [ackEmoji,setAckEmoji] = React.useState(false);
      const [aboutDraft,setAboutDraft] = React.useState(null);
      const [showAboutEditor,setShowAboutEditor] = React.useState(false);

      React.useEffect(()=>{
        let alive=true;
        async function load() {
          if (!userId) { if(alive){setError("Could not identify the signed-in account.");setLoading(false);} return; }
          const cached = api.metro.findByStoreName("UserProfileStore");
          const cachedBio = cached && cached.getUserProfile && cached.getUserProfile(String(userId)) && cached.getUserProfile(String(userId)).bio;
          try {
            const rest = api.metro.findByProps("getAPIBaseURL","patch");
            if (!rest || typeof rest.get !== "function") throw new Error("Discord profile API was not found.");
            const response = await Promise.race([rest.get({url:"/users/"+userId+"/profile"}),timeout(10000)]);
            const loaded = response && response.body && ((response.body.user_profile && response.body.user_profile.bio) ?? (response.body.user && response.body.user.bio));
            if(alive){setBio(typeof loaded==="string"?loaded:(typeof cachedBio==="string"?cachedBio:""));setLoading(false);}
          } catch(e) {
            if(alive) {
              if(typeof cachedBio==="string"){setBio(cachedBio);setLoading(false);}
              else {setError("Could not load your About Me. Reopen this page to retry.");setLoading(false);}
            }
          }
        }
        load();
        return ()=>{alive=false};
      },[userId]);

      if (!View || !Text || !ScrollView || !Pressable || !Image) return null;
      const saved = decode(bio || "");
      const selected = draft === null ? saved : draft;
      const about = aboutDraft === null ? stripPayload(bio || "") : aboutDraft;
      const nextBio = encode(about,selected);
      const tooLong = nextBio.length > BIO_LIMIT;
      const dirty = codes(selected)!==codes(saved) || about!==stripPayload(bio || "");
      const losesEmoji = /<a?:\w+:\d+>/.test(about) && !(user && user.premiumType);
      const styles = {
        page:{flex:1,backgroundColor:"#080808"},
        pad:{padding:15,paddingBottom:36},
        hero:{padding:16,backgroundColor:"#111",borderWidth:1,borderColor:"#292929",borderRadius:16,marginBottom:14},
        title:{color:"#fff",fontSize:20,fontWeight:"900",letterSpacing:1},
        muted:{color:"#999",fontSize:12,lineHeight:18,marginTop:6},
        group:{marginTop:14,backgroundColor:"#101010",borderWidth:1,borderColor:"#252525",borderRadius:13,overflow:"hidden"},
        groupTitle:{color:"#c6cbd4",fontSize:11,fontWeight:"800",letterSpacing:1,paddingHorizontal:12,paddingTop:13,paddingBottom:8},
        row:{minHeight:54,flexDirection:"row",alignItems:"center",paddingHorizontal:12,paddingVertical:8,borderTopWidth:1,borderTopColor:"#202020"},
        label:{color:"#eee",fontSize:13,fontWeight:"600",flex:1},
        button:{backgroundColor:"#d0d3da",paddingVertical:12,paddingHorizontal:14,borderRadius:10,alignItems:"center",marginTop:12},
        buttonText:{color:"#090909",fontWeight:"900",fontSize:13},
        secondary:{backgroundColor:"#1b1b1b",borderWidth:1,borderColor:"#333",paddingVertical:11,paddingHorizontal:14,borderRadius:10,alignItems:"center",marginTop:9},
        secondaryText:{color:"#eee",fontWeight:"700",fontSize:12},
        warning:{color:"#ffc56b",fontSize:12,lineHeight:18,marginTop:10},
        error:{color:"#ff8585",fontSize:12,lineHeight:18,marginTop:10},
        field:{color:"#fff",backgroundColor:"#171717",borderWidth:1,borderColor:"#333",borderRadius:10,padding:11,fontSize:13,marginTop:8}
      };
      const btn=(label,onPress,disabled,secondary)=>h(Pressable,{onPress,disabled,style:[secondary?styles.secondary:styles.button,{opacity:disabled?0.4:1}]},h(Text,{style:secondary?styles.secondaryText:styles.buttonText},label));
      const badgeChip=badge=>h(View,{key:badge.code,style:{alignItems:"center",padding:7,backgroundColor:"#181818",borderWidth:1,borderColor:"#333",borderRadius:11,width:74}},
        h(Image,{source:{uri:badgeUrl(badge)},style:{width:28,height:28}}),
        h(Text,{style:{color:"#ccc",fontSize:9,textAlign:"center",marginTop:5},numberOfLines:2},badge.name)
      );
      const toggle=badge=>setDraft(current=>{
        const list=current===null?saved:current;
        return list.some(item=>item.code===badge.code)?list.filter(item=>item.code!==badge.code):[...list,badge];
      });
      async function save() {
        if(!dirty||tooLong||saving)return;
        setSaving(true);setError("");
        try {
          const rest=api.metro.findByProps("getAPIBaseURL","patch");
          if(!rest||typeof rest.patch!=="function")throw new Error("Discord profile update API was not found.");
          const response=await Promise.race([rest.patch({url:"/users/@me/profile",body:{bio:nextBio}}),timeout(15000)]);
          const body=response&&response.body||{};
          const dispatcher=api.metro.findByProps("_interceptors","dispatch");
          if(dispatcher&&typeof dispatcher.dispatch==="function")dispatcher.dispatch({type:"USER_PROFILE_UPDATE_SUCCESS",userId:String(userId),...body});
          setBio(typeof body.bio==="string"?body.bio:nextBio);
          setDraft(null);setAboutDraft(null);setAckEmoji(false);
          api.toasts.showToast("Saved "+selected.length+" fake badge"+(selected.length===1?"":"s")+" to your profile.");
        } catch(e) {
          api.logger.error("Could not save fake badges",e);
          setError("Discord rejected the profile update. Your current About Me was not changed by this plugin.");
        } finally {setSaving(false);}
      }
      if(loading)return h(View,{style:{padding:24,alignItems:"center",backgroundColor:"#080808",flex:1}},h(ActivityIndicator,{color:"#c7ccd5"}),h(Text,{style:styles.muted},"Loading your profile..."));
      if(bio===null)return h(View,{style:{padding:18,backgroundColor:"#080808",flex:1}},h(Text,{style:styles.error},error||"Profile unavailable."));
      return h(ScrollView,{style:styles.page,contentContainerStyle:styles.pad},
        h(View,{style:styles.hero},
          h(Text,{style:styles.title},"FAKE BADGES"),
          h(Text,{style:styles.muted},"Choose profile badges. They use Discord's badge artwork, but their labels always say “fake, self-assigned with Distra”. They are not real Discord achievements."),
          h(Text,{style:badgeHookAvailable?styles.muted:styles.error},badgeHookAvailable?"Profile badge hook detected. Changes can render on profiles after saving.":"This Distra build does not expose the profile badge hook. Saving is disabled because the badges would not render."),
          h(Text,{style:{color:"#cbd0d9",fontSize:12,fontWeight:"700",marginTop:10}},selected.length+" selected")
        ),
        h(View,{style:styles.group},
          h(Text,{style:styles.groupTitle},"PROFILE PREVIEW"),
          h(View,{style:{flexDirection:"row",flexWrap:"wrap",gap:8,padding:12}},...(selected.length?selected.map(badgeChip):[h(Text,{key:"empty",style:styles.muted},"No badges selected yet.")]))
        ),
        ...BADGE_GROUPS.map(group=>h(View,{key:group.name,style:styles.group},
          h(Text,{style:styles.groupTitle},group.name.toUpperCase()),
          ...group.badges.map(badge=>{
            const active=selected.some(item=>item.code===badge.code);
            return h(Pressable,{key:badge.code,onPress:()=>toggle(badge),style:[styles.row,{backgroundColor:active?"#1b1d21":"transparent"}]},
              h(Image,{source:{uri:badgeUrl(badge)},style:{width:27,height:27,marginRight:11}}),
              h(Text,{style:styles.label},badge.name),
              h(Text,{style:{color:active?"#d7dce5":"#666",fontSize:12,fontWeight:"900"}},active?"✓":"＋")
            );
          })
        )),
        h(View,{style:styles.group},
          h(Text,{style:styles.groupTitle},"ABOUT ME"),
          h(Text,{style:styles.muted},"The badge selection is stored as invisible Unicode text at the end of your About Me. Your visible text is preserved."),
          h(Text,{style:{color:"#aaa",fontSize:11,marginTop:10}},nextBio.length+" / "+BIO_LIMIT+" characters"),
          h(Text,{style:{color:tooLong?"#ff8585":"#666",fontSize:11,marginTop:3}},tooLong?"Too many badges or too much text. Remove some badges or shorten About Me.":"Character limit available."),
          h(Pressable,{onPress:()=>{setShowAboutEditor(!showAboutEditor);setAboutDraft(about)},style:styles.secondary},h(Text,{style:styles.secondaryText},showAboutEditor?"Hide About Me editor":"Edit visible About Me text")),
          showAboutEditor?h(TextInput,{value:aboutDraft===null?about:aboutDraft,onChangeText:setAboutDraft,placeholder:"Your About Me",placeholderTextColor:"#666",multiline:true,style:[styles.field,{minHeight:88,textAlignVertical:"top"}]}):null,
          losesEmoji?h(Text,{style:styles.warning},"Warning: Discord may convert custom emoji in your About Me into plain text when saving."):null,
          losesEmoji?h(Pressable,{onPress:()=>setAckEmoji(v=>!v),style:{flexDirection:"row",alignItems:"center",marginTop:10}},h(Text,{style:{color:"#ddd",fontSize:12}},(ackEmoji?"☑ ":"□ ")+"I understand the emoji warning.")):null,
          error?h(Text,{style:styles.error},error):null,
          btn(saving?"Saving...":"Save to profile",save,!badgeHookAvailable||!dirty||tooLong||saving||(losesEmoji&&!ackEmoji),false),
          dirty?btn("Undo changes",()=>{setDraft(null);setAboutDraft(null);setAckEmoji(false)},saving,true):null
        ),
        h(Text,{style:{color:"#666",fontSize:10,lineHeight:15,marginTop:14}},"These are client-side profile decorations. They do not grant permissions, subscriptions, staff status or genuine Discord badges. Other Distra users with the compatible plugin may also see the labels marked fake.")
      );
    }
  });
})