// Fill these public Supabase values after creating your project. The anon key is designed for browser use;
// never put a service-role key in this file.
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
const sb = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
const panels = ["authPanel","accountPanel","settingsPanel","chatPanel","ownerPanel"];
let currentUser = null;

function show(id) { panels.forEach(p => $(p).classList.add("hidden")); $(id).classList.remove("hidden"); }
function status(id, msg) { $(id).textContent = msg; }
function token() { return sb?.auth.getSession().then(x => x.data.session?.access_token); }
async function api(url, options={}) {
  const accessToken = await token();
  const response = await fetch(url,{...options,headers:{"Content-Type":"application/json",...(accessToken?{Authorization:`Bearer ${accessToken}`}:{}) ,...(options.headers||{})}});
  const data = await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
async function checkOwner(user) {
  $("masagiSetting").classList.add("hidden");
  $("analyticsSetting").classList.add("hidden");
  if (!user) return;
  try {
    await api("/api/owner/check");
    $("masagiSetting").classList.remove("hidden");
    $("analyticsSetting").classList.remove("hidden");
  } catch (_) { /* non-owner: keep both controls hidden */ }
}
function paintAccount(user) {
  currentUser=user;
  if(user){$("accountEmail").textContent=user.email||"";$("accountPanel").classList.remove("hidden");$("chatPanel").classList.remove("hidden");}
  else {$("accountPanel").classList.add("hidden");$("chatPanel").classList.add("hidden");}
  document.querySelectorAll(".lock").forEach(x=>x.classList.toggle("hidden",!user));
}
async function syncPresence(){if(currentUser)try{await api("/api/presence",{method:"POST",body:"{}"});}catch(e){console.warn(e.message);}}
$("navHome").onclick=()=>{panels.forEach(p=>$(p).classList.add("hidden"));document.querySelector(".hero").scrollIntoView({behavior:"smooth"});};
$("navChat").onclick=()=>{if(!currentUser){show("authPanel");status("authStatus","Sign in to use Academy Chat.");return;}show("chatPanel");loadChat();};
$("navSettings").onclick=()=>show("settingsPanel");
$("navAccount").onclick=()=>{if(currentUser)show("accountPanel");else show("authPanel");};
$("showLogin").onclick=()=>show("authPanel");
$("showSettings").onclick=()=>show("settingsPanel");
$("googleLogin").onclick=async()=>{if(!sb)return status("authStatus","Add Supabase URL and anon key in public/app.js first.");const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin}});if(error)status("authStatus",error.message);};
$("emailLogin").onclick=async()=>{if(!sb)return status("authStatus","Supabase setup is required. See README.");const {data,error}=await sb.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error)status("authStatus",error.message);else{paintAccount(data.user);show("accountPanel");await syncPresence();}};
$("signup").onclick=async()=>{if(!sb)return status("authStatus","Supabase setup is required. See README.");const {error}=await sb.auth.signUp({email:$("email").value,password:$("password").value,options:{emailRedirectTo:location.origin}});status("authStatus",error?error.message:"Check your email to confirm your account.");};
$("forgot").onclick=async()=>{if(!sb)return status("authStatus","Supabase setup is required.");const {error}=await sb.auth.resetPasswordForEmail($("email").value,{redirectTo:location.origin});status("authStatus",error?error.message:"If the address is registered, a reset email will arrive.");};
$("logout").onclick=async()=>{await sb?.auth.signOut();paintAccount(null);show("authPanel");};
$("chooseWallpaper").onclick=()=>$("wallpaperPicker").click();
$("wallpaperPicker").onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/"))return status("wallpaperStatus","Please choose an image.");const reader=new FileReader();reader.onload=()=>{document.body.style.backgroundImage=`url("${reader.result}")`;localStorage.setItem("musaki-wallpaper",reader.result);status("wallpaperStatus","Wallpaper applied on this device.");};reader.readAsDataURL(file);};
$("removeWallpaper").onclick=()=>{document.body.style.backgroundImage="";localStorage.removeItem("musaki-wallpaper");$("wallpaperPicker").value="";status("wallpaperStatus","Default black background restored.");};
const saved=localStorage.getItem("musaki-wallpaper");if(saved)document.body.style.backgroundImage=`url("${saved}")`;
async function loadChat(){try{const data=await api("/api/chat");$("messages").innerHTML="";data.messages.forEach(m=>{const div=document.createElement("div");div.className="msg";const b=document.createElement("b");b.textContent=m.email||"Member";const p=document.createElement("p");p.textContent=m.message;div.append(b,p);$("messages").append(div);});$("messages").scrollTop=$("messages").scrollHeight;}catch(e){status("chatStatus",e.message);}}
$("refreshChat").onclick=loadChat;\n$("openMasagi").onclick=loadOwner;\n$("openAnalytics").onclick=loadOwner;
$("sendChat").onclick=async()=>{try{await api("/api/chat",{method:"POST",body:JSON.stringify({message:$("chatInput").value})});$("chatInput").value="";await loadChat();}catch(e){status("chatStatus",e.message);}};
async function loadOwner(){show("ownerPanel");try{const d=await api("/api/owner/analytics");$("totalSeen").textContent=d.totalSeen;$("activeNow").textContent=d.activeNow;$("userList").innerHTML="";d.users.slice(0,30).forEach(u=>{const p=document.createElement("p");p.textContent=`${u.email||"Unknown"} · ${new Date(u.last_seen).toLocaleString()}`;$("userList").append(p);});}catch(e){status("ownerStatus",e.message);}}
$("menuBtn").onclick=()=>{if(!currentUser)show("authPanel");else{show("settingsPanel");loadChat();}};
if(sb){sb.auth.getSession().then(({data})=>{paintAccount(data.session?.user||null);if(data.session?.user)syncPresence();});sb.auth.onAuthStateChange((_event,session)=>{paintAccount(session?.user||null);if(session?.user)syncPresence();});}
else status("authStatus","Setup needed: add Supabase URL and anon key, then follow README.");
// Owner dashboard is intentionally not linked as a public navigation item. It can be opened from
// the signed-in owner session using the Masagi Panel entry after your deployment is configured.
window.openMasagiPanel=loadOwner;
