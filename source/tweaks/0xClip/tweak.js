// 0xClip 1.0.1 - lịch sử clipboard riêng: chữ, link, ảnh; lọc, ghim, yêu thích, xóa tất cả. GPLv3.
// Sống trong SpringBoard nên đọc được thứ vừa copy ở mọi app. Cách đọc clipboard, bắt cú vuốt trên bàn phím và gửi Command-V
// là học theo ClipLog của 34306 (https://github.com/34306/jinsb).
if (typeof newClass !== "function" || typeof onPost !== "function" || typeof __jinsb === "undefined") throw new Error("0xClip cần jinsb 2.4.0 trở lên, và “Stay without jinsb” phải bật");
const thu = (viec, fn, hong = null) => { try { return fn(); } catch (e) { log("0xClip: " + viec + ": " + e); return hong; } };
const may = () => cls("UIApplication").sharedApplication(), tep = cls("NSFileManager").defaultManager(), bang = () => cls("UIPasteboard").generalPasteboard();

// ---------------- kho: một danh sách, mới nhất đứng đầu ----------------
// Mỗi mục: { id, loai: "chu" | "link" | "anh", text  hoặc  file, kieu, nang, luc, tu, sao, ghim }; ghim = lúc ghim, 0 là không ghim
const KHO = ["/var/mobile/Library/0xClip", "/var/mobile/Library/SpringBoard/0xClip", "/var/mobile/Library/Caches/0xClip"].find(p => thu("thư mục " + p, () => tep.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(p, true, null, null) && tep.isWritableFileAtPath_(p), false));
if (!KHO) throw new Error("0xClip: không có chỗ nào ghi được danh sách");
const SO = KHO + "/so.plist", duong = e => KHO + "/" + e.file;
let ds = [], so = 1000;
thu("đọc danh sách", () => {
  const d = cls("NSDictionary").dictionaryWithContentsOfFile_(SO); if (!d) return;
  try { ds = JSON.parse(d.json); } catch (e) { tep.moveItemAtPath_toPath_error_(SO, KHO + "/so-hong-" + Date.now() + ".plist", null); throw e; }
  for (const e of ds) e.id = ++so;
});
function luu() {
  const d = cls("NSPropertyListSerialization").dataWithPropertyList_format_options_error_({ json: JSON.stringify(ds) }, 200, 0, null);
  if (!d || !d.writeToFile_atomically_(SO, true)) log("0xClip: không ghi được danh sách");
}
const vut = e => { if (e.file) tep.removeItemAtPath_error_(duong(e), null); };
function gon() {                                              // mục ghim và yêu thích không bao giờ bị dọn
  const nhieu = Number(pref("soMuc")) || 200; let n = 0, anh = 0, chu = 0;
  ds = ds.filter(e => {
    if (e.sao || e.ghim) return true;
    n++; if (e.file) anh++; else chu += e.text.length;
    if (n <= nhieu && anh <= 60 && chu <= 2000000) return true;
    vut(e); return false;
  });
}
const giong = (a, b) => a.file ? !!b.file && a.nang === b.nang && tep.contentsEqualAtPath_andPath_(duong(a), duong(b)) : !b.file && a.text === b.text;
function them(e) {
  const cu = ds.find(k => giong(e, k));
  if (cu) { vut(e); ds = ds.filter(k => k !== cu); cu.luc = e.luc; cu.tu = e.tu; ds.unshift(cu); }       // copy lại thứ đã có: đưa lên đầu, giữ nguyên sao và ghim
  else { e.id = ++so; e.sao = false; e.ghim = 0; ds.unshift(e); }
  gon(); luu(); if (dangMo) ve();
}

// ---------------- đọc clipboard ----------------
// App vừa copy có thể chưa giao nội dung, và iOS có thể hỏi “Cho phép dán”. Đọc ngay trên luồng chính thì cả máy đứng chờ:
// một hàng đợi đọc, ở đây chỉ ngó xem đã xong chưa.
const LINK = /^(?:[a-z][a-z0-9+.-]*:\/\/\S+|www\.\S+\.\S+|(?:[a-z0-9-]+\.)+(?:com|net|org|vn|io|me|co|app|dev|info|shop|store|tv|ai|gg|ly|be|us|uk|jp|kr|cn)(?:[/?#:]\S*)?)$/i;
const laLink = s => s.length < 4000 && LINK.test(s.trim()), coLink = s => /https?:\/\/\S/i.test(s);
const KIEU = [["com.compuserve.gif", "gif"], ["public.png", "png"], ["public.jpeg", "jpg"], ["public.heic", "heic"], ["org.webmproject.webp", "webp"], ["public.tiff", "tiff"]];
const hang = cls("NSOperationQueue").alloc().init(); hang.setMaxConcurrentOperationCount_(2);
let dem = -1, boQua = 0, hoiLuc = 0;                                      // hoiLuc: lần gần nhất 0xClip đọc hoặc đưa ra; dem: số lần đổi đã xem; boQua: tới lúc này thì thay đổi là do chính 0xClip
function doc(sel, arg, xong) {
  const op = cls("NSInvocationOperation").alloc().initWithTarget_selector_object_(bang(), sel, arg), lan = dem, het = Date.now() + 120000; hoiLuc = Date.now();
  hang.addOperation_(op);
  const ngo = () => after(0.2, () => {
    if (!op.isFinished()) { if (Date.now() < het) ngo(); else log("0xClip: chờ mãi không có nội dung (app chưa giao, hoặc iOS còn đang hỏi)"); return; }
    thu("nội dung copy", () => xong(op.result(), lan));
  });
  ngo();
}
const tenApp = () => { try { const a = may().call("_accessibilityFrontMostApplication"); return a ? String(a.displayName() || "") : ""; } catch (e) { return ""; } };
function xem() {
  const b = bang(), n = b.changeCount(); if (n === dem) return false;
  dem = n; if (Date.now() < boQua) return true;
  const loai = (b.pasteboardTypes() || []).map(String); if (!loai.length) return true;
  if (loai.some(t => /(Concealed|Transient)Type$/i.test(t))) { log("0xClip: bỏ qua một mục được đánh dấu là mật khẩu"); return true; }
  const tu = tenApp(), luc = Date.now(), anh = KIEU.find(k => loai.includes(k[0]));
  if (anh) { if (pref("anh")) docAnh(anh, tu, luc); return true; }
  if (!pref("chu") && !pref("link")) return true;
  const coChu = loai.some(t => /text|string/i.test(t) && !/html|rtf|webarchive/i.test(t)), url = !coChu && loai.includes("public.url");
  doc(url ? "URL" : "string", null, v => {
    const s = url && v ? String(v.absoluteString()) : v; if (typeof s !== "string" || !s.trim()) return;
    if (s.length > 100000) { log("0xClip: đoạn chữ quá dài, không lưu (" + s.length + " ký tự)"); return; }
    const k = laLink(s) ? "link" : "chu"; if (pref(k)) them({ loai: k, text: k === "link" ? s.trim() : s, luc, tu });
  });
  return true;
}
function docAnh([kieu, duoi], tu, luc) {
  doc("dataForPasteboardType:", kieu, d => {
    const e = { loai: "anh", file: luc + "-" + ++so + "." + duoi, kieu, nang: d ? Number(d.length()) : 0, luc, tu };
    if (!e.nang || e.nang > 30000000 || !d.writeToFile_atomically_(duong(e), true)) { log("0xClip: không lưu được ảnh (" + e.nang + " byte)"); return; }
    them(e);
  });
}
function nghe() {                                             // tin báo tới trước khi số đếm kịp đổi: ngó lại vài lần
  if (thu("clipboard", xem)) return; const lan = dem;
  for (const s of [0.3, 1, 2.5]) after(s, () => { if (dem === lan) thu("clipboard", xem); });
}
onPost("com.apple.pasteboard.notify.changed", nghe);

// ---------------- đưa một mục ra và dán ----------------
function dua(e) {
  const b = bang(); boQua = Date.now() + 700; hoiLuc = Date.now();
  if (!e.file) b.setString_(e.text);
  else {
    const p = duong(e), d = cls("NSData").dataWithContentsOfFile_(p), n = d ? Number(d.length()) : 0; if (!n) throw new Error("mất tệp ảnh " + e.file);
    if (n <= 262144) b.setData_forPasteboardType_(d, e.kieu);
    else if (e.kieu === "com.compuserve.gif") b.setItemProviders_([cls("NSItemProvider").alloc().initWithContentsOfURL_(cls("NSURL").fileURLWithPath_(p))]);
    else b.setImage_(cls("UIImage").imageWithContentsOfFile_(p));
  }
  dem = b.changeCount();
}
const C = __jinsb.tools.C; let hid = 0n;
function phim(ma, xuong) {                                    // một phím của bàn phím rời, gửi tới ô đang gõ
  const cf = C("CFAllocatorGetDefault"); if (!hid) hid = C("IOHIDEventSystemClientCreate", cf);
  const e = hid ? C("IOHIDEventCreateKeyboardEvent", cf, C("mach_absolute_time"), 7n, BigInt(ma), xuong ? 1n : 0n, 0n) : 0n; if (!e) throw new Error("không tạo được phím");
  C("IOHIDEventSetSenderID", e, 0x8000000817319375n); C("IOHIDEventSystemClientDispatchEvent", hid, e); C("CFRelease", e);
}
const dan = () => { let t = 0.02; for (const [ma, xuong] of [[0xE3, true], [0x19, true], [0x19, false], [0xE3, false]]) { after(t, () => thu("dán", () => phim(ma, xuong))); t += 0.04; } };       // Command xuống, V, Command lên

// ---------------- màu, chữ, hình ----------------
const mau = (hex, a = 1) => cls("UIColor").colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, a);
const BO = {
  toi: { nen: "1B1B1F", the: "28282D", o: "3A3A42", nut: "2D2D33", nutChu: "D4D4DA", chon: "FFFFFF", chonChu: "111111", chu: "FFFFFF", phu: "9A9AA2", mo: "7C7C84", link: "6DB4FF", ke: "3A3A40", do: "FF6B6B", doNen: "38252A", thanh: "5A5A62" },
  sang: { nen: "F1F1F5", the: "FFFFFF", o: "E8E8EE", nut: "E2E2E9", nutChu: "3A3A42", chon: "17171A", chonChu: "FFFFFF", chu: "111114", phu: "6E6E76", mo: "A4A4AD", link: "0A66D0", ke: "E3E3E9", do: "D92D2D", doNen: "FBE1E1", thanh: "C4C4CC" },
};
const co = (to, dam = 0) => cls("UIFont").systemFontOfSize_weight_(to, dam), hinhs = new Map();       // font hệ thống: đúng font máy đang dùng
const hinh = (ten, to) => { const k = ten + to; if (!hinhs.has(k)) hinhs.set(k, cls("UIImage").systemImageNamed_withConfiguration_(ten, cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(to, 5))); return hinhs.get(k); };
let M = null, boMau = "";
function chonMau() {
  const kieu = String(pref("nen")), toi = kieu === "Luôn tối" || kieu !== "Luôn sáng" && Number(cls("UIScreen").mainScreen().traitCollection().userInterfaceStyle()) !== 1, ten = toi ? "toi" : "sang";
  if (ten === boMau) return false;
  boMau = ten; M = { vang: mau(toi ? "FFC93C" : "F0A800"), cam: mau("FF7A2F"), trang: mau("FFFFFF"), trong: cls("UIColor").clearColor() }; for (const k of Object.keys(BO[ten])) M[k] = mau(BO[ten][k]);
  return true;
}
const hai = n => String(n).padStart(2, "0");
function gio(ms) {
  const d = new Date(ms), nay = new Date(), g = hai(d.getHours()) + ":" + hai(d.getMinutes()), ngay = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), cach = Math.round((ngay(nay) - ngay(d)) / 86400000);
  return cach <= 0 ? g : cach === 1 ? "hôm qua " + g : d.getDate() + "/" + (d.getMonth() + 1) + (d.getFullYear() === nay.getFullYear() ? " " : "/" + d.getFullYear() + " ") + g;
}
const nang = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const LOAI = { chu: ["Chữ", "text.alignleft"], link: ["Link", "link"], anh: ["Ảnh", "photo"] };
const nho = cls("NSCache").alloc().init(); nho.setCountLimit_(80);
function anhNho(e) {
  const co = nho.objectForKey_(e.file); if (co) return co;
  const to = cls("UIImage").imageWithContentsOfFile_(duong(e)); if (!to) return null;
  const [w, h] = to.size(), k = Math.min(1, 52 / Math.min(w, h)), a = to.imageByPreparingThumbnailOfSize_([Math.max(1, w * k), Math.max(1, h * k)]) || to;
  nho.setObject_forKey_(a, e.file); return a;
}

// ---------------- bảng danh sách ----------------
const THE = [["tat", "Tất cả", null, "Xóa tất cả", () => true], ["chu", "Chữ", "text.alignleft", "Xóa hết chữ", e => e.loai === "chu"], ["link", "Link", "link", "Xóa hết link", e => e.loai === "link" || e.loai === "chu" && coLink(e.text)],
  ["anh", "Ảnh", "photo", "Xóa hết ảnh", e => e.loai === "anh"], ["sao", "Yêu thích", "star", "Xóa yêu thích", e => e.sao]];
const TRONG = ["Chưa copy gì", "Chưa có chữ nào", "Chưa có link nào", "Chưa có ảnh nào", "Chạm ngôi sao để thêm vào đây"];
let cua = null, tam = null, bangDs = null, trong = null, nutXoa = null, nutDong = null, thanh = null, tieuDe = null, nutThe = [], cuon = null;
let dangMo = false, the = 0, khuc = [], man = [0, 0], xoay = 1, dungCanh = null, lanXoa = 0, choXoa = false;
const caoDong = () => String(pref("dong")) === "2 dòng" ? 84 : 66;
const layMuc = at => { const k = khuc[at.section()]; return k ? k[1][at.row()] : null; };

function ve() {                                               // tính lại và vẽ lại danh sách
  const hop = ds.filter(THE[the][4]), ghim = hop.filter(e => e.ghim).sort((a, b) => b.ghim - a.ghim), con = hop.filter(e => !e.ghim);
  khuc = [["Đã ghim", ghim], [THE[the][0] === "sao" ? "Yêu thích" : "Gần đây", con]].filter(k => k[1].length);
  bangDs.setRowHeight_(caoDong()); bangDs.reloadData(); trong.setText_(TRONG[the]); trong.setHidden_(hop.length > 0);
}
function datNutXoa(chu, hoi) {
  nutXoa.setTitle_forState_(" " + chu, 0); nutXoa.setTitleColor_forState_(hoi ? M.trang : M.do, 0); nutXoa.setTintColor_(hoi ? M.trang : M.do); nutXoa.setBackgroundColor_(hoi ? mau("E5383B") : M.doNen);
  const r = Math.ceil(nutXoa.intrinsicContentSize()[0]) + 24, W = tam.bounds()[2]; nutXoa.setFrame_([W - 56 - r, 18, r, 32]);
}
function thoiXoa() { lanXoa++; choXoa = false; datNutXoa(THE[the][3], false); }
function bamXoa() {                                           // chạm hai lần mới xóa; mục ghim luôn được chừa, mục yêu thích chỉ xóa trong thẻ Yêu thích
  const di = ds.filter(e => THE[the][4](e) && !e.ghim && (THE[the][0] === "sao" || !e.sao)), lan = ++lanXoa, hoi = !choXoa && di.length > 0;
  if (choXoa && di.length) { const bo = new Set(di); ds = ds.filter(e => !bo.has(e)); di.forEach(vut); luu(); log("0xClip: đã xóa", di.length, "mục"); ve(); }
  choXoa = hoi; datNutXoa(hoi ? "Xóa " + di.length + " mục?" : di.length ? "Đã xóa" : "Không có gì để xóa", hoi);
  after(hoi ? 3 : 1.5, () => { if (lan === lanXoa) thoiXoa(); });
}
function datThe() {
  let x = 14; nutThe.forEach((b, i) => {
    const chon = i === the, c = chon ? M.chonChu : M.nutChu; b.setBackgroundColor_(chon ? M.chon : M.nut); b.setTitleColor_forState_(c, 0); b.setTintColor_(c);
    const r = Math.ceil(b.intrinsicContentSize()[0]) + 24; b.setFrame_([x, 4, r, 32]); x += r + 7;
  });
  cuon.setContentSize_([x + 7, 40]);
}
function toMau() {
  cua.setOverrideUserInterfaceStyle_(boMau === "toi" ? 2 : 1); tam.setBackgroundColor_(M.nen); thanh.setBackgroundColor_(M.thanh); tieuDe.setTextColor_(M.chu); trong.setTextColor_(M.phu);
  nutDong.setBackgroundColor_(M.nut); nutDong.setTintColor_(M.nutChu); bangDs.setSeparatorColor_(M.ke);
}
function nutMoi(ten, to, viec) { const b = cls("UIButton").buttonWithType_(0); if (ten) b.setImage_forState_(hinh(ten, to), 0); b.addTarget_action_forControlEvents_(tam, viec, 64); return b; }
function nutChu(ten, chu, viec) {                             // nút viên thuốc: hình nhỏ rồi tới chữ
  const b = nutMoi(ten, 13, viec); b.titleLabel().setFont_(co(14, 0.23)); b.setTitle_forState_(ten ? " " + chu : chu, 0); b.layer().setCornerRadius_(16); return b;
}
function oMoi(ma, cao, rong) {                                // một dòng: hình, hai dòng chữ, sao, ghim
  const o = cls("UITableViewCell").alloc().initWithStyle_reuseIdentifier_(0, ma), v = o.contentView(); o.setFrame_([0, 0, rong, cao]); v.setFrame_([0, 0, rong, cao]);
  const a = cls("UIImageView").alloc().initWithFrame_([12, (cao - 46) / 2, 46, 46]); a.layer().setCornerRadius_(11); a.setClipsToBounds_(true);
  const r = rong - 70 - 88, t = cls("UILabel").alloc().initWithFrame_([70, 11, r, cao - 43]), s = cls("UILabel").alloc().initWithFrame_([70, cao - 30, r, 18]);
  t.setFont_(co(15.5)); t.setNumberOfLines_(cao > 70 ? 2 : 1); t.setAutoresizingMask_(2); s.setFont_(co(12.5)); s.setAutoresizingMask_(2);
  const sao = nutMoi(null, 0, "ox_sao:"), ghim = nutMoi(null, 0, "ox_ghim:"); sao.setFrame_([rong - 86, 0, 42, cao]); ghim.setFrame_([rong - 44, 0, 42, cao]); sao.setAutoresizingMask_(1); ghim.setAutoresizingMask_(1);
  sao.setAccessibilityLabel_("Yêu thích"); ghim.setAccessibilityLabel_("Ghim");
  for (const x of [a, t, s, sao, ghim]) v.addSubview_(x); return o;
}
function dienO(o, e) {
  const [a, t, s, sao, ghim] = o.contentView().subviews(), L = LOAI[e.loai] || LOAI.chu; o.setBackgroundColor_(M.the);
  const nhoi = e.file ? thu("ảnh nhỏ", () => anhNho(e)) : null;
  a.setContentMode_(nhoi ? 2 : 4); a.setImage_(nhoi || hinh(L[1], 18)); a.setTintColor_(M.nutChu); a.setBackgroundColor_(M.o);
  t.setText_(e.file ? "Ảnh " + nang(e.nang) : e.text.slice(0, 400).replace(/\s+/g, " ").trim()); t.setTextColor_(e.loai === "link" ? M.link : M.chu);
  s.setText_(L[0] + (e.tu ? " từ " + e.tu : "") + ", " + gio(e.luc)); s.setTextColor_(M.phu);
  sao.setTag_(e.id); sao.setImage_forState_(hinh(e.sao ? "star.fill" : "star", 17), 0); sao.setTintColor_(e.sao ? M.vang : M.mo);
  ghim.setTag_(e.id); ghim.setImage_forState_(hinh(e.ghim ? "pin.fill" : "pin", 17), 0); ghim.setTintColor_(e.ghim ? M.cam : M.mo);
}
function doi(nut, viec) { const id = Number(nut.tag()), e = ds.find(k => k.id === id); if (!e) return; viec(e); luu(); rung(); ve(); }
const rung = () => { try { cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0).impactOccurred(); } catch (e) { } };
function chon(e) {
  if (thu("chọn", () => { dua(e); return true; })) { rung(); dong(); if (pref("dan")) after(e.file ? 0.45 : 0.18, dan); }
}

const hanh = fn => ["v24@0:8@16", (self, orig, x) => { thu("bấm", () => fn(x)); }];
const Bang = newClass("OxClipPanel", "UIView", {
  "ox_dong:": hanh(() => dong()), "ox_mo:": hanh(() => mo()), "ox_xoa:": hanh(bamXoa), "ox_sao:": hanh(b => doi(b, e => { e.sao = !e.sao; })), "ox_ghim:": hanh(b => doi(b, e => { e.ghim = e.ghim ? 0 : Date.now(); })),
  "ox_the:": hanh(b => { the = Number(b.tag()); datThe(); thoiXoa(); ve(); if (khuc.length) bangDs.setContentOffset_animated_([0, 0], false); }),
  "numberOfSectionsInTableView:": ["q24@0:8@16", () => khuc.length],
  "tableView:numberOfRowsInSection:": ["q32@0:8@16q24", (self, orig, t, k) => khuc[k] ? khuc[k][1].length : 0],
  "tableView:viewForHeaderInSection:": ["@32@0:8@16q24", (self, orig, t, k) => {
    const v = cls("UIView").alloc().initWithFrame_([0, 0, 320, 30]), l = cls("UILabel").alloc().initWithFrame_([6, 4, 300, 22]); l.setText_(khuc[k] ? khuc[k][0] : ""); l.setFont_(co(13, 0.23)); l.setTextColor_(M.phu); v.addSubview_(l); return v;
  }],
  "tableView:cellForRowAtIndexPath:": ["@32@0:8@16@24", (self, orig, t, at) => {
    const cao = caoDong(), ma = "ox" + cao, o = t.dequeueReusableCellWithIdentifier_(ma) || oMoi(ma, cao, t.bounds()[2] - 28), e = layMuc(at); if (e) thu("dòng", () => dienO(o, e)); return o;
  }],
  "tableView:didSelectRowAtIndexPath:": ["v32@0:8@16@24", (self, orig, t, at) => { t.deselectRowAtIndexPath_animated_(at, true); const e = layMuc(at); if (e) chon(e); }],
  "tableView:canEditRowAtIndexPath:": ["B32@0:8@16@24", () => true],
  "tableView:titleForDeleteConfirmationButtonForRowAtIndexPath:": ["@32@0:8@16@24", () => "Xóa"],
  "tableView:commitEditingStyle:forRowAtIndexPath:": ["v40@0:8@16q24@32", (self, orig, t, kieu, at) => { const e = layMuc(at); if (kieu !== 1 || !e) return; ds = ds.filter(k => k !== e); vut(e); luu(); ve(); }],
  // Mọi cú vuốt dài trên máy đều hỏi ở đây trước: chỉ nhận cú bắt đầu trên bàn phím và đi lên.
  "gestureRecognizerShouldBegin:": ["B24@0:8@16", (self, orig, g) => String(g.name() || "") !== "0xclip" || thu("vuốt bàn phím", () => tuBanPhim(g), false) === true],
});

function canhNay() {                                          // cảnh (scene) của SpringBoard trên màn hình đang dùng
  try { const c = may().windowSceneManager().activeDisplayWindowScene(); if (c) return c; } catch (e) { }
  const all = (may().connectedScenes().allObjects() || []).filter(c => c.isKindOfClass_(cls("UIWindowScene"))); return all.find(c => c.activationState() === 0) || all[0] || null;
}
const huong = () => { try { const o = Number(may().activeInterfaceOrientation()); return o >= 1 && o <= 4 ? o : 1; } catch (e) { return 1; } };
const khoa = () => { for (const hoi of [() => cls("SBLockScreenManager").sharedInstance().isUILocked(), () => may().isLocked()]) try { return !!hoi(); } catch (e) { } return false; };
// Cửa sổ tự tạo không xoay theo giao diện: khung của nó luôn tính theo màn hình dựng đứng, nên phải tự quay.
const GOC = [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2], ngang = () => xoay >= 3;
function khung([x, y, w, h]) {                                // chữ nhật trên giao diện -> khung của cửa sổ
  const c = Math.round(Math.cos(GOC[xoay])), s = Math.round(Math.sin(GOC[xoay])), dx = x + w / 2 - man[0] / 2, dy = y + h / 2 - man[1] / 2, [W, H] = ngang() ? [man[1], man[0]] : man, [a, b] = ngang() ? [h, w] : [w, h];
  return [W / 2 + c * dx - s * dy - a / 2, H / 2 + s * dx + c * dy - b / 2, a, b];
}
const kich = () => [Math.min(man[0], 480), Math.round(Math.min(man[1] * (man[0] > man[1] ? 0.85 : 0.62), 600))], cho = hien => { const [W, H] = kich(); return khung([(man[0] - W) / 2, man[1] - (hien ? H : 0), W, H]); };
function datTam() {
  const [W, H] = kich(), c = Math.cos(GOC[xoay]), s = Math.sin(GOC[xoay]);
  tam.setTransform_([1, 0, 0, 1, 0, 0]); tam.setBounds_([0, 0, W, H]); tam.setCenter_(ngang() ? [H / 2, W / 2] : [W / 2, H / 2]); tam.setTransform_([c, s, -s, c, 0, 0]);
}
function dung(canh) {
  const [W, H] = kich(), V = cls("UIView");
  cua = cls("UIWindow").alloc().initWithWindowScene_(canh); cua.setWindowLevel_(1101); cua.setBackgroundColor_(M.trong);
  tam = Bang.alloc().initWithFrame_([0, 0, W, H]); tam.setClipsToBounds_(true); tam.layer().setCornerRadius_(28); tam.layer().setMaskedCorners_(3); cua.addSubview_(tam);
  const dau = V.alloc().initWithFrame_([0, 0, W, 58]); dau.setAutoresizingMask_(2); tam.addSubview_(dau);
  thanh = V.alloc().initWithFrame_([W / 2 - 20, 7, 40, 5]); thanh.layer().setCornerRadius_(2.5); thanh.setAutoresizingMask_(5); dau.addSubview_(thanh);
  tieuDe = cls("UILabel").alloc().initWithFrame_([18, 18, 120, 32]); tieuDe.setText_("0xClip"); tieuDe.setFont_(co(21, 0.3)); dau.addSubview_(tieuDe);
  nutDong = nutMoi("xmark", 13, "ox_dong:"); nutDong.setFrame_([W - 46, 18, 32, 32]); nutDong.setAutoresizingMask_(1); nutDong.layer().setCornerRadius_(16); nutDong.setAccessibilityLabel_("Đóng"); dau.addSubview_(nutDong);
  nutXoa = nutChu("trash", "Xóa tất cả", "ox_xoa:"); nutXoa.setAutoresizingMask_(1); dau.addSubview_(nutXoa);
  const xuong = cls("UISwipeGestureRecognizer").alloc().initWithTarget_action_(tam, "ox_dong:"); xuong.setDirection_(8); dau.addGestureRecognizer_(xuong);
  cuon = cls("UIScrollView").alloc().initWithFrame_([0, 58, W, 42]); cuon.setAutoresizingMask_(2); cuon.setShowsHorizontalScrollIndicator_(false); tam.addSubview_(cuon);
  nutThe = THE.map(([, chu, ten], i) => { const b = nutChu(ten, chu, "ox_the:"); b.setTag_(i); cuon.addSubview_(b); return b; });
  bangDs = cls("UITableView").alloc().initWithFrame_style_([0, 102, W, H - 102], 2); bangDs.setAutoresizingMask_(18); bangDs.setBackgroundColor_(M.trong); bangDs.setLayoutMargins_([0, 14, 0, 14]); bangDs.setSeparatorInset_([0, 70, 0, 12]);
  bangDs.setSectionHeaderHeight_(30); bangDs.setSectionFooterHeight_(6); bangDs.setSectionHeaderTopPadding_(0); bangDs.setContentInset_([0, 0, 24, 0]); bangDs.setDataSource_(tam); bangDs.setDelegate_(tam); tam.addSubview_(bangDs);
  trong = cls("UILabel").alloc().initWithFrame_([20, 170, W - 40, 30]); trong.setTextAlignment_(1); trong.setFont_(co(15)); trong.setAutoresizingMask_(2); tam.addSubview_(trong);
  toMau();
}
function truot(toi, giay) { const V = cls("UIView"); V.beginAnimations_context_(null, null); V.setAnimationDuration_(giay); V.setAnimationCurve_(2); cua.setFrame_(toi); V.commitAnimations(); }
function docMan(canh) { const b = canh.screen().bounds(); man = [b[2], b[3]]; xoay = huong(); }
function sanSang() { if (cua) return true; const c = canhNay(); if (!c) return false; docMan(c); chonMau(); dung(c); cua.setFrame_(cho(false)); return true; }
function dong(ngay) {
  if (!dangMo) return; dangMo = false; if (dungCanh) dungCanh(); dungCanh = null; lanXoa++; choXoa = false;
  if (ngay) { cua.setHidden_(true); return; } truot(cho(false), 0.22); after(0.26, () => { if (!dangMo) cua.setHidden_(true); });
}
function mo() {
  if (dangMo) { dong(); return; } if (khoa()) return;          // màn hình khóa: không cho ai xem
  thu("clipboard", xem); const c = canhNay(); if (!c || !sanSang()) { log("0xClip: chưa có chỗ để hiện bảng"); return; }
  docMan(c); if (!c.isEqual_(cua.windowScene())) cua.setWindowScene_(c); if (chonMau()) toMau();
  the = 0; cua.setFrame_(cho(false)); datTam(); datThe(); thoiXoa(); ve(); bangDs.setContentOffset_animated_([0, 0], false); cuon.setContentOffset_animated_([0, 0], false);
  cua.setHidden_(false); dangMo = true; rung(); truot(cho(true), 0.28);
  dungCanh = every(0.5, () => {                               // xoay máy thì xoay theo, khóa máy thì đóng ngay
    if (!dangMo) return; if (khoa()) { dong(true); return; } const c = canhNay(); if (!c || !c.isEqual_(cua.windowScene())) { dong(true); return; }
    const cu = [...man, xoay].join(); docMan(c); if ([...man, xoay].join() !== cu) { cua.setFrame_(cho(true)); datTam(); thoiXoa(); }
  });
}

// ---------------- cách mở ----------------
const LEN = [0, 4, 8, 1, 2];                                  // hướng “lên” của giao diện, nhìn từ cửa sổ cử chỉ (cửa sổ này không xoay)
let vuot = null, mep = null;
function tuBanPhim(g) {
  if (dangMo || Number(g.direction()) !== LEN[huong()] || khoa()) return false;
  const m = cls("UIScreen").mainScreen(), v = g.view(), p = v.convertPoint_toCoordinateSpace_(g.locationInView_(v), m.fixedCoordinateSpace());
  return !!may().systemUIScenesCoordinator().inputUISceneController().pointInScreenFixedCoordinateSpace_isInsideKeyboardContentOnDisplay_(p, m.displayIdentity());
}
function datVuot(bat) {
  if (bat && !vuot) {
    if (!sanSang()) throw new Error("chưa có bảng"); const q = cls("_UISystemGestureManager").sharedInstance(), m = cls("UIScreen").mainScreen();
    vuot = [4, 8, 2, 1].map(h => {                            // mỗi hướng một cái: một cái nhiều hướng thì không bao giờ nhận
      const g = cls("UISwipeGestureRecognizer").alloc().initWithTarget_action_(tam, "ox_mo:"); g.setDirection_(h); g.setName_("0xclip"); g.setDelegate_(tam); g.setDelaysTouchesEnded_(false);
      for (const [k, x] of [["minimumPrimaryMovement", 110], ["maximumSecondaryMovement", 90], ["maximumDuration", 0.8]]) g.setValue_forKey_(x, k);       // phải dài: gõ phím thường không dính
      q.addGestureRecognizer_toDisplayWithIdentity_(g, m.displayIdentity()); return g;
    });
  }
  for (const g of vuot || []) g.setEnabled_(!!bat);
}
function datMep(ben) {                                        // một dải hẹp trong suốt ở mép: 1 phải, -1 trái, 0 không có
  if (!ben) { if (mep) mep.setHidden_(true); return; } const c = canhNay(); if (!c || !sanSang()) throw new Error("chưa có bảng");
  if (!mep) { mep = cls("UIWindow").alloc().initWithWindowScene_(c); mep.setWindowLevel_(1100); mep.setBackgroundColor_(M.trong); const g = cls("UISwipeGestureRecognizer").alloc().initWithTarget_action_(tam, "ox_mo:"); g.setDirection_(4); mep.addGestureRecognizer_(g); }
  if (!dangMo) docMan(c); mep.setFrame_(khung([ben > 0 ? man[0] - 14 : 0, Math.round(man[1] * 0.55), 14, Math.round(man[1] * 0.35)])); mep.setHidden_(false);
}
function xepCachMo(bat) { const k = String(pref("mo")); thu("vuốt bàn phím", () => datVuot(bat && /bàn phím/.test(k))); thu("mép màn hình", () => datMep(!bat ? 0 : /mép phải/.test(k) ? 1 : /mép trái/.test(k) ? -1 : 0)); }
onPost("com.34306.cliplog.toggle", () => { if (pref("nut")) thu("mở", mo); });

// ---------------- câu hỏi “Cho phép dán” ----------------
// Câu hỏi do tiến trình "pasted" gửi tới SpringBoard. Cách chính (theo ClipLog 2.5.0): trả lời ngay, hộp không kịp hiện.
// Cách dự phòng, cùng với 0xPaste: hộp đã hiện thì giấu đi và bấm nút. Bấm trễ hơn 0xPaste, chỉ khi hộp còn đó, nên bật cả hai cũng không bấm hai lần.
const NUT = ["cho phép dán", "allow paste"], NHA = ["màn hình chính", "home screen", "springboard", "jinsb"]; let bat = true, deNguyen = false;
const sach = s => s === null || s === undefined ? "" : String(s).normalize("NFC").replace(/\s+/g, " ").trim();
function duoc(de) {                                           // “A” muốn dán từ “B”: có phải việc của 0xClip không, hay là mọi app
  if (!bat) return false; if (pref("moiApp")) return true; if (!pref("hoi")) return false;
  const ten = [...sach(de).matchAll(/[“"«„]([^“”"«»„]+)[”"»“]/g)].map(m => m[1].trim().toLowerCase());
  return ten.length > 1 ? ten.slice(0, 2).some(t => NHA.includes(t)) : Date.now() - hoiLuc < 5000;
}
const deCua = item => { for (const k of ["alertHeader", "alertMessage"]) try { const s = item.valueForKey_(k); if (/[“"«„]/.test(String(s || ""))) return s; } catch (e) { } return ""; };
hook("SBAlertItemsController", "activateAlertItem:", (self, orig, item) => {
  const tra = !deNguyen && bat && item && thu("câu hỏi", () => item.isKindOfClass_(cls("SBUserNotificationAlert")) && String(item.valueForKey_("alertSource")) === "pasted" && duoc(deCua(item)) && item.call("respondsToSelector:", "_sendResponseAndCleanUp:"), false);
  if (!tra) return orig();
  after(0, () => { if (thu("trả lời", () => { item.call("_sendResponseAndCleanUp:", 1); return true; })) return; deNguyen = true; thu("câu hỏi", () => self.activateAlertItem_(item)); deNguyen = false; });       // không trả lời được thì hiện như thường
});
const nutCho = hop => { const nut = (hop.actions() || []).find(a => NUT.includes(sach(a.title()).toLowerCase())); return nut && duoc(hop.title()) ? nut : null; };
const manHop = hop => { const p = hop.presentationController(), v = p ? p.containerView() : null; return v || hop.view(); };
const conDo = hop => !!hop.viewIfLoaded() && !!hop.view().window() && !hop.isBeingDismissed();
hook("UIAlertController", "viewWillAppear:", (hop, orig) => { orig(); thu("hộp hỏi", () => { if (nutCho(hop)) manHop(hop).setAlpha_(0); }); });
hook("UIAlertController", "viewDidAppear:", (hop, orig) => {
  orig(); const nut = thu("hộp hỏi", () => nutCho(hop)); if (!nut) return;
  const v = manHop(hop), hien = () => thu("hộp hỏi", () => v.setAlpha_(1)); v.setAlpha_(0);
  after(0.06, () => {
    if (!thu("hộp hỏi", () => conDo(hop), false)) return;
    const xong = thu("bấm Cho phép", () => { for (const [s, ...a] of [["_dismissWithAction:", nut], ["_dismissAnimated:triggeringAction:triggeredByPopoverDimmingView:dismissCompletion:", false, nut, false, null]]) if (hop.call("respondsToSelector:", s)) { hop.call(s, ...a); return true; } return false; }, false);
    if (!xong) { log("0xClip: không bấm được, hiện lại hộp"); hien(); }
  });
  after(2, () => { if (thu("hộp hỏi", () => conDo(hop), false)) hien(); });       // không để một hộp vô hình nằm lại
});

// ---------------- bật, tắt ----------------
after(1.5, () => { if (dem < 0) thu("clipboard", () => { dem = bang().changeCount(); }); if (bat) xepCachMo(true); });
onPrefs(() => { if (bat) xepCachMo(true); if (dangMo) { if (chonMau()) { toMau(); datThe(); thoiXoa(); } ve(); } });
onSwitch(on => { bat = !!on; if (on) thu("clipboard", () => { dem = bang().changeCount(); }); else dong(true); xepCachMo(bat); });
log("0xClip 1.0.1: có", ds.length, "mục, lưu ở", KHO);
