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
    const [a,b,c]=await Promise.all([semua("master_item",["nama_item","kode_item"]),semua("stok",["lokasi","kode_item"]),semua("bom",["id"])]);
    bom=c;
    items=a;stok=new Map(b.map(x=>[x.lokasi+"|"+x.kode_item,Number(x.qty)]));
    R();
  }catch(e){$("#v").innerHTML=`<div class="warn">Gagal memuat: ${esc(e.message)}</div><button class="p" onclick="muat()">Coba lagi</button>`}
}

function halLogin(pesan){
  let url="",key="";try{url=localStorage.url||"";key=localStorage.getItem("key")||""}catch(e){}
  const tetap=window.SB?"hidden":"";if(window.SB){url=SB.url;key=SB.key}
  $("#v").innerHTML=`<h2>Masuk</h2><div class="f">
  <label ${tetap}>Project URL<input id="url" value="${esc(url)}"></label>
  <label ${tetap}>Publishable key<input id="key" value="${esc(key)}"></label>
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
    if(window.SB||localStorage.url&&localStorage.getItem("key")){
      buat(window.SB?SB.url:localStorage.url,window.SB?SB.key:localStorage.getItem("key"));
      const r=await db.auth.getSession();
      if(r.data.session)return muat();
    }
  }catch(e){}
  db=null;halLogin();
})();

/* ---- Barang Datang & Transfer Mutasi ---- */
const OUTS=["Kalibrasi","Test Food","Waste / Spoil","Guest Compliment","Staff Meal","Expired","Lainnya"];
let PIC="",SHIFT="Shift 1",sibuk=false,tm,GN=0;
function msg(t,bad){const e=$("#m");e.textContent=t;e.className=bad?"bad":"";e.style.display="block";clearTimeout(tm);tm=setTimeout(()=>e.style.display="none",4000)}
const hariIni=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Jakarta"});
const pilih=v=>{v=(v||"").trim().toLowerCase();return v?items.find(i=>i.kode_item.toLowerCase()==v||i.nama_item.toLowerCase()==v):null};
const opsi=a=>a.map(x=>`<option>${x}</option>`).join("");

function baris(){
  const n=GN++;
  return `<tr data-i="${n}" class="hasdel"><td data-label="Barang"><input id="gk-${n}" list="dl" placeholder="Nama / kode barang" onchange="pilihBarang(${n})" style="min-width:200px"></td>
  <td class="r" data-label="Jumlah"><input id="gq-${n}" class="n" type="number" min="0" step="any"></td>
  <td data-label="Satuan" id="gs-${n}">–</td>
  ${tab=="masuk"?`<td class="r" data-label="Harga / satuan"><input id="gp-${n}" class="n" type="number" min="0" step="any" placeholder="Opsional"></td>`:""}
  <td class="del"><button type="button" onclick="hapusBaris(this)">&times;</button></td></tr>`;
}
function tambahBaris(){$("#gb").insertAdjacentHTML("beforeend",baris())}
function hapusBaris(b){b.closest("tr").remove();if(!$("#gb tr"))tambahBaris()}
function pilihBarang(n){
  const i=pilih($("#gk-"+n).value),c=$("#gs-"+n);
  if(!i){c.textContent="–";return}
  $("#gk-"+n).value=i.nama_item;
  const isi=Number(i.isi_per_kemasan)||0;
  c.innerHTML=`<select id="gu-${n}"><option value="1">${esc(i.satuan)}</option>${isi>1?`<option value="${isi}" ${tab=="masuk"?"selected":""}>Kemasan (isi ${fmt(isi)})</option>`:""}</select>`;
  const rows=document.querySelectorAll("#gb tr");
  if(rows[rows.length-1].dataset.i==n)tambahBaris();
}
function formMutasi(masukan){
  GN=0;
  return `<h2>${masukan?"Barang Masuk / Pembelian":"Transfer / Barang Keluar"}</h2><div class="f">
  <label>Shift<select onchange="SHIFT=this.value">${["Shift 1","Shift 2","Shift 3"].map(s=>`<option ${s==SHIFT?"selected":""}>${s}</option>`).join("")}</select></label>
  <label>PIC (Admin)<input value="${esc(PIC)}" oninput="PIC=this.value" placeholder="Nama PIC"></label>
  <label>Tanggal<input type="date" id="d" value="${hariIni()}" max="${hariIni()}"></label>
  ${masukan?`<label>Supplier<input id="sup" placeholder="Nama supplier"></label><label>Tujuan (Ke)<select id="ke"><option value="">-- Pilih --</option>${opsi(LOCS)}</select></label>`
  :`<label>Dari Departemen<select id="dari"><option value="">-- Pilih --</option>${opsi(LOCS)}</select></label>
  <label>Ke<select id="ke"><option value="">-- Pilih --</option><optgroup label="Departemen">${opsi(LOCS)}</optgroup><optgroup label="Keluar">${opsi(OUTS)}</optgroup></select></label>
  <label>Catatan<input id="cat" maxlength="60" placeholder="Wajib jika Lainnya"></label>`}</div>
  <div class="sc cards"><table class="fgrid"><thead><tr><th>Barang<th class="r">Jumlah<th>Satuan${masukan?'<th class="r">Harga / satuan':""}<th></tr></thead><tbody id="gb">${baris()+baris()+baris()}</tbody></table></div>
  <button onclick="tambahBaris()">+ Baris</button> <button class="p" onclick="simpanMutasi()">${masukan?"Simpan Barang Masuk":"Simpan"}</button>
  <datalist id="dl">${items.map(i=>`<option value="${esc(i.nama_item)}">${esc(i.kode_item)}</option>`).join("")}</datalist>`;
}
V.masuk=()=>formMutasi(true);
V.tf=()=>formMutasi(false);

async function simpanMutasi(){
  if(sibuk)return;
  const masukan=tab=="masuk",tgl=$("#d").value,dari=masukan?"Supplier":$("#dari").value,ke=$("#ke").value;
  const catatan=(masukan?$("#sup"):$("#cat")).value.trim();
  if(!PIC.trim())return msg("Isi nama PIC dulu.",1);
  if(!tgl||!dari||!ke||dari==ke)return msg("Isi tanggal, asal, dan tujuan yang berbeda.",1);
  if(ke=="Lainnya"&&!catatan)return msg("Isi catatan untuk Lainnya.",1);
  const rows=[],pakai={};
  for(const tr of document.querySelectorAll("#gb tr")){
    const n=tr.dataset.i,nama=$("#gk-"+n).value.trim(),q=Number($("#gq-"+n).value);
    if(!nama&&!q)continue;
    const i=pilih(nama);
    if(!i||!(q>0))return msg("Periksa barang dan jumlah: "+(nama||"baris kosong"),1);
    const m=Number($("#gu-"+n)?.value)||1,h=masukan?Number($("#gp-"+n).value):0;
    rows.push({kode_item:i.kode_item,qty:q*m,harga_unit:h>0?h/m:null});
    pakai[i.kode_item]=(pakai[i.kode_item]||0)+q*m;
  }
  if(!rows.length)return msg("Isi minimal satu barang.",1);
  if(!masukan){
    const kurang=Object.keys(pakai).filter(k=>pakai[k]>(stok.get(dari+"|"+k)||0));
    if(kurang.length&&!confirm(kurang.length+" barang melebihi stok "+dari+". Tetap simpan?"))return;
  }
  sibuk=true;msg("Menyimpan...");
  try{
    const awal=(masukan?"IN-":"TRF-")+tgl.slice(2).replaceAll("-","")+"-";
    const c=await db.from("mutasi_barang").select("keterangan").like("keterangan",awal+"%").order("keterangan",{ascending:false}).limit(1);
    if(c.error)throw c.error;
    const no=awal+String((c.data[0]?Number(c.data[0].keterangan.slice(awal.length)):0)+1).padStart(3,"0");
    const r=await db.from("mutasi_barang").insert(rows.map(x=>({...x,tanggal:tgl,shift:SHIFT,dari,ke,tipe:masukan?"Barang Masuk":"Transfer",pic:PIC.trim(),keterangan:no,catatan:catatan||null})));
    if(r.error)throw r.error;
    await muat();
    msg("Tersimpan: "+no);
  }catch(e){msg("Gagal: "+e.message,1)}
  sibuk=false;
}
/* ---- JSUI: dropdown pencarian yang bisa di-scroll (pengganti datalist bawaan browser) ----
   Otomatis berlaku untuk setiap <input list="..."> yang sudah ada; tidak perlu mengubah form lain. */
function cbInit(){}
(function(){
  const CB={inp:null,box:null,items:[],act:-1,all:false};
  const h=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const MAX=80;

  function box(){
    if(CB.box)return CB.box;
    const b=document.createElement("div");
    b.className="cb";b.style.display="none";
    // mencegah input kehilangan fokus saat menyentuh daftar
    b.addEventListener("mousedown",e=>e.preventDefault());
    b.addEventListener("click",e=>{const o=e.target.closest("[data-i]");if(o)choose(+o.dataset.i)});
    document.body.appendChild(b);CB.box=b;return b;
  }
  function options(inp){
    const dl=document.getElementById(inp.getAttribute("data-cb"));
    if(!dl)return [];
    return [...dl.options].map(o=>({v:o.value,c:(o.textContent||o.label||"").trim()}));
  }
  function render(){
    const inp=CB.inp;if(!inp)return;
    const b=box(),all=options(inp);
    const toks=CB.all?[]:inp.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list=all;
    if(toks.length){
      list=all.filter(o=>{const t=(o.v+" "+o.c).toLowerCase();return toks.every(k=>t.includes(k))});
      const q=toks.join(" ");
      list.sort((a,c)=>(a.v.toLowerCase().startsWith(q)?0:1)-(c.v.toLowerCase().startsWith(q)?0:1));
    }
    const shown=list.slice(0,MAX);
    CB.items=shown;CB.act=shown.length&&toks.length?0:-1;
    b.innerHTML=shown.length
      ?shown.map((o,i)=>`<div class="o${i===CB.act?" on":""}" data-i="${i}"><b>${h(o.v)}</b>${o.c?`<span>${h(o.c)}</span>`:""}</div>`).join("")+(list.length>MAX?`<div class="e">+${list.length-MAX} lagi, ketik untuk mempersempit</div>`:"")
      :`<div class="e">${all.length?"Tidak ada hasil":"Daftar belum tersedia"}</div>`;
    b.style.display="block";b.scrollTop=0;place();
  }
  function place(){
    const inp=CB.inp,b=CB.box;if(!inp||!b||b.style.display==="none")return;
    const r=inp.getBoundingClientRect(),vv=window.visualViewport;
    const top=vv?vv.offsetTop:0,bot=vv?vv.offsetTop+vv.height:innerHeight,W=vv?vv.width:innerWidth;
    if(r.bottom<top||r.top>bot){close();return}
    const below=bot-r.bottom-8,above=r.top-top-8;
    b.style.minWidth=Math.min(Math.max(r.width,220),W-16)+"px";
    b.style.maxWidth=(W-16)+"px";
    let left=r.left;
    if(left+b.offsetWidth>W-8)left=W-8-b.offsetWidth;
    b.style.left=Math.max(8,left)+"px";
    if(below>=200||below>=above){
      b.style.maxHeight=Math.max(120,Math.min(300,below))+"px";
      b.style.top=(r.bottom+2)+"px";
    }else{
      b.style.maxHeight=Math.max(120,Math.min(300,above))+"px";
      b.style.top=Math.max(top+4,r.top-b.offsetHeight-2)+"px";
    }
  }
  function open(inp){
    if(!inp.hasAttribute("data-cb")){
      inp.setAttribute("data-cb",inp.getAttribute("list"));
      inp.removeAttribute("list");           // matikan popup bawaan browser
      inp.setAttribute("autocomplete","off");
    }
    CB.inp=inp;
    const v=inp.value.trim().toLowerCase();
    // fokus pada kolom yang sudah terisi: tampilkan semua pilihan agar bisa diganti
    CB.all=!v||options(inp).some(o=>o.v.toLowerCase()===v);
    render();
    if(CB.all&&v)try{inp.select()}catch(e){}
  }
  function close(){
    if(CB.box)CB.box.style.display="none";
    CB.inp=null;CB.items=[];CB.act=-1;
  }
  function choose(i){
    const o=CB.items[i],inp=CB.inp;if(!o||!inp)return;
    inp.value=o.v;
    inp.dispatchEvent(new Event("input",{bubbles:true}));
    inp.dispatchEvent(new Event("change",{bubbles:true}));
    close();
    if(window.matchMedia&&matchMedia("(pointer:coarse)").matches)inp.blur(); // tutup keyboard di HP
  }
  function move(d){
    if(!CB.items.length)return;
    CB.act=(CB.act+d+CB.items.length)%CB.items.length;
    CB.box.querySelectorAll(".o").forEach((e,i)=>e.classList.toggle("on",i===CB.act));
    const a=CB.box.querySelector(".o.on");if(a)a.scrollIntoView({block:"nearest"});
  }

  document.addEventListener("focusin",e=>{
    const t=e.target;
    if(t&&t.tagName==="INPUT"&&(t.hasAttribute("list")||t.hasAttribute("data-cb"))){
      if(CB.inp!==t)open(t);
    }else if(CB.box&&!CB.box.contains(t))close();
  });
  document.addEventListener("click",e=>{
    const t=e.target;
    // tap ulang pada kolom yang sudah fokus tapi daftarnya tertutup
    if(t&&t.tagName==="INPUT"&&t.hasAttribute("data-cb")&&CB.inp!==t&&document.activeElement===t)open(t);
  });
  document.addEventListener("input",e=>{
    if(e.target===CB.inp&&e.isTrusted){CB.all=false;render()}
  });
  document.addEventListener("keydown",e=>{
    if(!CB.inp||e.target!==CB.inp)return;
    if(e.key==="ArrowDown"){e.preventDefault();move(1)}
    else if(e.key==="ArrowUp"){e.preventDefault();move(-1)}
    else if(e.key==="Enter"){if(CB.act>=0){e.preventDefault();choose(CB.act)}}
    else if(e.key==="Escape"||e.key==="Tab")close();
  });
  document.addEventListener("pointerdown",e=>{
    if(!CB.inp)return;
    if(e.target===CB.inp||(CB.box&&CB.box.contains(e.target)))return;
    close();
  },true);
  window.addEventListener("scroll",e=>{if(CB.box&&CB.inp&&!CB.box.contains(e.target))place()},true);
  window.addEventListener("resize",()=>place());
  if(window.visualViewport){visualViewport.addEventListener("resize",place);visualViewport.addEventListener("scroll",place)}
})();
/* akhir JSUI */

/* ---- Stock Opname, Manufacture, Riwayat ---- */
var bom;
async function nomor(pre,tgl){
  const awal=pre+tgl.slice(2).replaceAll("-","")+"-";
  const c=await db.from("mutasi_barang").select("keterangan").like("keterangan",awal+"%").order("keterangan",{ascending:false}).limit(1);
  if(c.error)throw c.error;
  return awal+String((c.data[0]?Number(c.data[0].keterangan.slice(awal.length)):0)+1).padStart(3,"0");
}
async function kirim(pre,tipe,tgl,rows){
  const no=await nomor(pre,tgl);
  const r=await db.from("mutasi_barang").insert(rows.map(x=>({...x,tanggal:tgl,shift:SHIFT,tipe,pic:PIC.trim(),keterangan:no})));
  if(r.error)throw r.error;
  return no;
}
async function proses(f){
  if(sibuk)return;
  if(!PIC.trim())return msg("Isi nama PIC dulu.",1);
  sibuk=true;
  try{const t=await f();if(t){await muat();msg(t)}}catch(e){msg("Gagal: "+e.message,1)}
  sibuk=false;
}
const kepala=()=>`<label>Shift<select onchange="SHIFT=this.value">${["Shift 1","Shift 2","Shift 3"].map(s=>`<option ${s==SHIFT?"selected":""}>${s}</option>`).join("")}</select></label>
  <label>PIC (Admin)<input value="${esc(PIC)}" oninput="PIC=this.value"></label>
  <label>Tanggal<input type="date" id="d" value="${hariIni()}" max="${hariIni()}"></label>`;
const lokasi=(id,label)=>`<label>${label}<select id="${id}"><option value="">-- Pilih --</option>${opsi(LOCS)}</select></label>`;
const daftar=()=>`<datalist id="dl">${items.map(i=>`<option value="${esc(i.nama_item)}">${esc(i.kode_item)}</option>`).join("")}</datalist>`;

V.so=()=>{GN=0;return `<h2>Stock Opname</h2><div class="info">Isi jumlah fisik. Item yang tidak diisi tidak diubah.</div><div class="f">${kepala()}${lokasi("lok","Departemen")}</div>
  <div class="sc cards"><table class="fgrid"><thead><tr><th>Barang<th class="r">Jumlah fisik<th>Satuan<th></tr></thead><tbody id="gb">${baris()+baris()+baris()}</tbody></table></div>
  <button onclick="tambahBaris()">+ Baris</button> <button class="p" onclick="simpanSO()">Simpan Penyesuaian Stok</button>${daftar()}`};
function simpanSO(){proses(async()=>{
  const lok=$("#lok").value,tgl=$("#d").value,hit=new Map();
  if(!lok||!tgl){msg("Pilih departemen dan tanggal.",1);return}
  for(const tr of document.querySelectorAll("#gb tr")){
    const n=tr.dataset.i,nama=$("#gk-"+n).value.trim(),v=$("#gq-"+n).value;
    if(!nama&&v==="")continue;
    const i=pilih(nama);
    if(!i||v===""||Number(v)<0){msg("Periksa barang dan jumlah: "+nama,1);return}
    hit.set(i.kode_item,Number(v)*(Number($("#gu-"+n)?.value)||1));
  }
  if(!hit.size){msg("Isi minimal satu barang.",1);return}
  const st=new Map((await semua("stok",["lokasi","kode_item"])).filter(x=>x.lokasi==lok).map(x=>[x.kode_item,Number(x.qty)]));
  const rows=[];
  for(const [k,q] of hit){
    const s=Math.round((q-(st.get(k)||0))*1000)/1000;
    if(s)rows.push({kode_item:k,qty:Math.abs(s),dari:s>0?"Opname":lok,ke:s>0?lok:"Opname"});
  }
  if(!rows.length){msg("Sama dengan stok, tidak ada perubahan.");return}
  return "Tersimpan: "+await kirim("SO-","Opname",tgl,rows);
})}

const resep=()=>[...new Map(bom.map(b=>[b.kode_output,b.nama_output])).entries()];
const nm=k=>items.find(i=>i.kode_item==k)?.nama_item||k;
V.mf=()=>`<h2>Manufacture (WIP)</h2><div class="f">${kepala()}${lokasi("asal","Lokasi asal (bahan diambil)")}${lokasi("tuju","Lokasi tujuan (hasil masuk)")}
  <label>Resep (BOM)<select id="res" onchange="lihat()"><option value="">-- Pilih --</option>${resep().sort((a,b)=>String(a[1]).localeCompare(b[1])).map(([k,n])=>`<option value="${esc(k)}">${esc(n||k)}</option>`).join("")}</select></label>
  <label>Batch<input id="batch" type="number" min="0" step="any" value="1" oninput="lihat()"></label>
  <label>Hasil aktual<input id="hasil" type="number" min="0" step="any" placeholder="Opsional"></label></div>
  <div id="mp"></div><button class="p" onclick="simpanMf()">Simpan WIP</button>`;
function lihat(){
  const k=$("#res").value,b=Number($("#batch").value)||0;
  $("#mp").innerHTML=k?`<div class="sc"><table><tr><th>Bahan<th class="r">Qty<th>Satuan</tr>${bom.filter(x=>x.kode_output==k).map(x=>`<tr><td>${esc(nm(x.kode_bahan))}<td class="r">${fmt(x.qty*b)}<td>${esc(x.satuan)}</tr>`).join("")}</table></div>`:"";
}
function simpanMf(){proses(async()=>{
  const k=$("#res").value,b=Number($("#batch").value),asal=$("#asal").value,tuju=$("#tuju").value,tgl=$("#d").value;
  if(!k||!(b>0)||!asal||!tuju||!tgl){msg("Lengkapi lokasi, resep, batch, dan tanggal.",1);return}
  if(!items.some(i=>i.kode_item==k)){msg("Kode hasil "+k+" belum ada di Master Item.",1);return}
  const lines=bom.filter(x=>x.kode_output==k),hasil=Number($("#hasil").value)||lines[0].hasil_resep*b;
  const rows=lines.map(x=>({kode_item:x.kode_bahan,qty:x.qty*b,dari:asal,ke:"Produksi"}));
  rows.push({kode_item:k,qty:hasil,dari:"Produksi",ke:tuju});
  return "Tersimpan: "+await kirim("MFG-","Manufacture",tgl,rows);
})}

V.riw=()=>{setTimeout(async()=>{
  const r=await db.from("mutasi_barang").select("*").order("id",{ascending:false}).limit(200);
  if(tab!="riw")return;
  $("#rhv").innerHTML=r.error?esc(r.error.message):`<div class="sc"><table><tr><th>Dokumen<th>Tanggal<th>Barang<th class="r">Qty<th>Dari<th>Ke<th>PIC</tr>${r.data.map(x=>`<tr><td>${esc(x.keterangan)}<td>${esc(x.tanggal)}<td>${esc(nm(x.kode_item))}<td class="r">${fmt(x.qty)}<td>${esc(x.dari)}<td>${esc(x.ke)}<td>${esc(x.pic)}</tr>`).join("")}</table></div>`;
});return `<h2>Riwayat</h2><p>200 baris terakhir.</p><div id="rhv">Memuat...</div>`};
