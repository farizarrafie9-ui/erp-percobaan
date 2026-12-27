const LOCS=["Gudang","Bar","Kitchen","Bakery"],
NAV=[["Dashboard","dash"],["Stok Realtime","stok"],
 {g:"Purchasing",i:[["Barang Datang","masuk"],["Purchase Order","po"],["Riwayat PO","po_history"],["Rincian Pembelian","beli"]]},
 {g:"Inventory",i:[["Transfer Mutasi","tf"],["Stock Opname","so"]]},
 {g:"Production",i:[["Manufacture","mf"],["Penjualan POS","pos"]]},
 {g:"Master",i:[["Item","m_item"],["Resep (BOM)","m_bom"],["Konversi Satuan","m_conv"],["Supplier","m_sup"]]},
 {g:"Report",i:[["Riwayat","riw"],["Laporan Penjualan","sales"],["Penjualan per Item","itm"],["Laporan HPP","hpp"],["Laporan & Closing","lap"]]}];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Number(n).toLocaleString("id-ID",{maximumFractionDigits:2});
let db,tab="stok",SL="Semua",cari="",items=[],stok=new Map();
const OPEN={};

// Ambil semua baris (Supabase membatasi 1000 baris per permintaan)
async function semua(tabel,urut){
  let out=[];
  for(let i=0;;i+=1000){
    let q=db.from(tabel).select("*");
    for(const k of urut)q=q.order(k);
    const r=await q.range(i,i+999);
    if(r.error)throw r.error;
    out=out.concat(r.data);
    if(r.data.length<1000)return out;
  }
}
async function muat(){
  if(!db)return;
  $("#v").innerHTML="<p>Memuat data...</p>";
  try{
    const [a,b]=await Promise.all([semua("master_item",["nama_item","kode_item"]),semua("stok",["lokasi","kode_item"])]);
    items=a;stok=new Map(b.map(x=>[x.lokasi+"|"+x.kode_item,Number(x.qty)]));
    R();
  }catch(e){$("#v").innerHTML=`<div class="warn">Gagal memuat: ${esc(e.message)}</div><button class="p" onclick="muat()">Coba lagi</button>`}
}

function halLogin(pesan){
  let url="",key="";try{url=localStorage.url||"";key=localStorage.getItem("key")||""}catch(e){}
  $("#v").innerHTML=`<h2>Masuk</h2><div class="f">
  <label>Project URL<input id="url" value="${esc(url)}"></label>
  <label>Publishable key<input id="key" value="${esc(key)}"></label>
  <label>Email<input id="email" type="email"></label>
  <label>Password<input id="pass" type="password"></label></div>
  <button class="p" onclick="masuk()">Masuk</button><p>${esc(pesan||"")}</p>`;
}
function buat(url,key){
  if(key.startsWith("sb_secret_"))throw new Error("Itu secret key. Pakai publishable key.");
  db=supabase.createClient(url,key);
}
async function masuk(){
  const url=$("#url").value.trim().replace(/\/+$/,""),key=$("#key").value.trim();
  try{
    buat(url,key);
    const r=await db.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#pass").value});
    if(r.error)throw r.error;
    try{localStorage.url=url;localStorage.setItem("key",key)}catch(e){}
    muat();
  }catch(e){db=null;halLogin("Gagal masuk: "+e.message)}
}
async function keluar(){if(db)await db.auth.signOut();db=null;items=[];stok=new Map();halLogin()}

function tabName(t){
  for(const n of NAV){
    if(!n.g&&n[1]==t)return n[0];
    if(n.g){const x=n.i.find(y=>y[1]==t);if(x)return x[0]}
  }
  return "ERP";
}
function sb(o){$("#sb").classList.toggle("open",!!o);$("#ov").classList.toggle("open",!!o)}
function closeMdl(){$("#mdl").style.display="none"}
function go(t){tab=t;sb(0);window.scrollTo(0,0);if(db)R()}
function hdr(){
  $("#nav").innerHTML=NAV.map(n=>{
    if(!n.g)return `<button class="${n[1]==tab?"on":""}" onclick="go('${n[1]}')">${n[0]}</button>`;
    const act=n.i.some(x=>x[1]==tab),open=OPEN[n.g]!==undefined?OPEN[n.g]:act;
    return `<button class="${act&&!open?"on":""}" onclick="OPEN['${n.g}']=${!open};hdr()">${n.g}<span class="ch">${open?"&#9662;":"&#9656;"}</span></button>`+
      (open?`<div class="sub">${n.i.map(x=>`<button class="${x[1]==tab?"on":""}" onclick="go('${x[1]}')">${esc(x[0])}</button>`).join("")}</div>`:"");
  }).join("");
  $("#ht").textContent=tabName(tab);
  document.querySelectorAll("#bb button[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t==tab));
}
function filt(v){
  cari=v;v=v.toLowerCase();
  document.querySelectorAll("tr[data-q]").forEach(tr=>tr.style.display=tr.dataset.q.includes(v)?"":"none");
}
const V={
  stok(){
    const all=SL=="Semua",locs=all?LOCS:[SL],nm=all?"Semua Departemen":SL;let total=0;
    const body=items.map(i=>{
      const ss=locs.map(l=>stok.get(l+"|"+i.kode_item)||0),h=Number(i.harga_per_satuan)||0;
      const val=ss.reduce((a,x)=>a+Math.max(x,0),0)*h;total+=val;
      return `<tr data-q="${esc((i.kode_item+" "+i.nama_item).toLowerCase())}" class="${ss.some(x=>x<0)?"neg":""}"><td>${esc(i.nama_item)}<td>${esc(i.satuan)}${ss.map(x=>`<td class="r">${fmt(x)}`).join("")}${all?`<td class="r"><b>${fmt(ss.reduce((a,x)=>a+x,0))}</b>`:""}<td class="r">Rp ${fmt(h)}<td class="r">Rp ${fmt(val)}</tr>`;
    }).join("");
    return `<h2>Stok &amp; Valuasi: ${nm}</h2><div class="f">
    <label>Departemen<select onchange="SL=this.value;R()">${["Semua",...LOCS].map(l=>`<option ${l==SL?"selected":""}>${l}</option>`).join("")}</select></label>
    <label>Cari item<input value="${esc(cari)}" placeholder="Kode / nama" oninput="filt(this.value)"></label></div>
    <div class="sc"><table><tr><th>Nama Item<th>Satuan${locs.map(l=>`<th class="r">${all?l:"Stok"}`).join("")}${all?'<th class="r">Total':""}<th class="r">Harga/Sat<th class="r">Total Nilai</tr>${body}</table></div>
    <p><b>Total valuasi ${nm}: Rp ${fmt(total)}</b></p>`;
  }
};
function R(){
  hdr();
  $("#v").innerHTML=V[tab]?V[tab]():`<h2>${esc(tabName(tab))}</h2><div class="info">Menu ini belum dipindah. Untuk sementara pakai aplikasi lama.</div>`;
  if(tab=="stok")filt(cari);
}

(async function(){
  hdr();
  try{
    if(localStorage.url&&localStorage.getItem("key")){
      buat(localStorage.url,localStorage.getItem("key"));
      const r=await db.auth.getSession();
      if(r.data.session)return muat();
    }
  }catch(e){}
  db=null;halLogin();
})();
