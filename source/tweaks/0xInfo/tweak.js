// 0xInfo 0.1 - thời tiết, báo thức kế tiếp, nhiệt độ pin, số W sạc và sóng SIM thứ hai trên thanh trạng thái. GPLv3.
// Cách gắn vào thanh trạng thái và lấy màu theo nền: như NetHUD của 34306 (https://github.com/34306/jinsb) và 0xLunar.
// Cách tải thời tiết: học từ WeatherLock của YV5B0. Cách đo đảo: học từ DittoLink (https://github.com/project-dy/jinsb-repo). Đều GPLv3.
// Thời tiết: Open-Meteo.com (CC BY 4.0). Chỉ gửi tới đó tọa độ đã làm tròn 0,1 độ (khoảng 10 km), hoặc tên nơi bạn tự ghi. Ngoài ra không gửi gì.
if (typeof newClass !== "function" || typeof onPost !== "function" || typeof __jinsb === "undefined") throw new Error("0xInfo cần jinsb 2.4.0 trở lên, và “Stay without jinsb” phải bật");
const daGhi = {}; const ghi = chu => { if (daGhi[chu]) return; daGhi[chu] = true; log("0xInfo: " + chu); }, thu = (viec, fn, hong = null) => { try { return fn(); } catch (e) { ghi(viec + ": " + e); return hong; } };
const T = __jinsb.tools, C = T.C, may = () => cls("UIApplication").sharedApplication(), coHam = (o, s) => !!o && !!o.call("respondsToSelector:", s), so = (k, md) => { const n = Number(pref(k)); return pref(k) === null || !Number.isFinite(n) ? md : n; }, co = k => pref(k) !== false;
let bat = true; const tinh = { troi: "chưa có", bao: "chưa có", pin: "chưa có", song: "chưa có" };       // tình trạng từng nguồn, để xem khi bấm Kiểm tra

// ---------------- chạy nền: việc có thể chậm thì để hàng đợi làm, SpringBoard không phải đứng chờ ----------------
let hangDoi = null;
function nen(dich, ham, kem, xong, cho = 40) {
  const op = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", dich, ham, kem); if (!hangDoi) hangDoi = cls("NSOperationQueue").alloc().init(); hangDoi.addOperation_(op); let lan = 0;
  const xem = () => { if (!op.isFinished()) { if (++lan < cho) after(0.5, xem); else xong(null, "chờ quá lâu"); return; } let r = null, loi = ""; try { r = op.result(); } catch (e) { loi = String(e); } xong(r, loi); }; after(0.2, xem);
}
function tai(url, xong) { nen(cls("NSData"), "dataWithContentsOfURL:", cls("NSURL").URLWithString_(url), (d, loi) => { let k = null; if (d) k = thu("đọc thời tiết", () => JSON.parse(String(cls("NSString").alloc().call("initWithData:encoding:", d, 4)))); xong(k, loi || "không có mạng"); }, 60); }

// ---------------- pin ----------------
// Đọc thẳng từ bộ quản lý pin (AppleSmartBattery). Gọi hàm C chỉ với số nguyên, và tham số đầu phải khác 0, nên phải hỏi cổng trước.
let cong = 0n, pinMay = 0n, pinLoi = "", pin = { do: null, w: 0, sac: false };
const KHOA = ["Temperature", "ExternalConnected", "Voltage", "InstantAmperage", "PowerTelemetryData", "AdapterDetails"], khoaP = {};
function timPin() {
  if (pinMay) return true; const o = cls("NSMutableData").dataWithLength_(16), ok = T.keep(T.unwrap(o)), cho = T.m(ok.p, "mutableBytes"); if (!cho) throw new Error("không có chỗ nhớ");
  for (const ham of ["IOMasterPort", "IOMainPort"]) { if (cong) break; try { const kq = C(ham, C("mach_host_self") & 0xffffffffn, cho) & 0xffffffffn; if (kq === 0n) { const b = atobNho(String(o.base64EncodedStringWithOptions_(0))); cong = BigInt((b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0); } else pinLoi = ham + " " + kq; } catch (e) { pinLoi = String(e); } }
  if (!cong) throw new Error("không có cổng IOKit, " + pinLoi);
  for (const ten of ["AppleSmartBattery", "IOPMPowerSource"]) { const tim = C("IOServiceMatching", T.mem(ten)); if (!tim) continue; pinMay = C("IOServiceGetMatchingService", cong, tim) & 0xffffffffn; if (pinMay) { ghi("pin: đọc từ " + ten); return true; } }       // hàm này tự nhả tim
  throw new Error("không thấy bộ quản lý pin");
}
function atobNho(t) { const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", ra = []; let g = 0, n = 0; for (const c of t) { const i = B.indexOf(c); if (i < 0) continue; g = g << 6 | i; n += 6; if (n >= 8) { n -= 8; ra.push(g >> n & 255); } } return ra; }
function docKhoa(ten) { const k = khoaP[ten] = khoaP[ten] || T.keep(ten), p = C("IORegistryEntryCreateCFProperty", pinMay, k.p, 0n, 0n); if (!p) return null; try { return T.nativeAt(p); } finally { C("CFRelease", p); } }
const soTu = v => { const n = Number(v); return Number.isFinite(n) ? (n > 9e18 ? n - 18446744073709551616 : n) : 0; }, trongDs = (d, k) => { try { return d ? soTu(typeof d.objectForKey_ === "function" && !(k in d) ? d.objectForKey_(k) : d[k]) : 0; } catch (e) { return 0; } };
function docPin() {
  timPin(); const t = soTu(docKhoa(KHOA[0])), sac = !!Number(docKhoa(KHOA[1])), moi = { do: null, w: 0, sac }; if (t > 500 && t < 9000) moi.do = t / 100;       // phần trăm độ C: 3120 là 31,2
  let nguon = ""; if (sac) { const v = soTu(docKhoa(KHOA[2])), a = soTu(docKhoa(KHOA[3])), do_ = docKhoa(KHOA[4]), sacW = docKhoa(KHOA[5]), vao = trongDs(do_, "SystemPowerIn") / 1000, vaoPin = v * a / 1e6, ghiTren = trongDs(sacW, "Watts"); moi.w = vao > 0.3 && vao < 200 ? vao : vaoPin > 0.3 && vaoPin < 200 ? vaoPin : 0; nguon = ", vào " + vao.toFixed(1) + "W, vào pin " + vaoPin.toFixed(1) + "W, củ sạc " + ghiTren + "W"; }
  pin = moi; tinh.pin = (moi.do === null ? "không có nhiệt độ (" + t + ")" : moi.do.toFixed(1) + "°C") + (sac ? ", đang sạc" + nguon : ", không sạc");
}

// ---------------- báo thức ----------------
let quanBao = null, baoThuc = null, baoLuc = 0, baoDang = false;
function docBao() {
  if (baoDang || !co("hienBao")) return; if (!quanBao) { const k = cls("MTAlarmManager"); if (!k) throw new Error("iOS này không có MTAlarmManager"); quanBao = k.alloc().init(); }
  const ham = ["alarmsSync", "alarmsIncludingSleepAlarmSync"].find(h => coHam(quanBao, h)), mot = ham ? null : ["nextAlarmSync"].find(h => coHam(quanBao, h)); if (!ham && !mot) throw new Error("iOS này không cho hỏi danh sách báo thức");
  baoDang = true; baoLuc = Date.now();
  nen(quanBao, ham || mot, null, (r, loi) => {
    baoDang = false; thu("báo thức", () => {
      if (!r) { baoThuc = null; tinh.bao = loi ? "lỗi: " + loi : "không có báo thức"; ve(); return; } const ds = ham ? (Array.isArray(r) ? r : r.allObjects ? r.allObjects() : []) : [r], nay = Date.now() / 1000; let gan = null, bat_ = 0;
      for (const b of ds) { if (!b || coHam(b, "isEnabled") && !b.isEnabled()) continue; bat_++; const d = coHam(b, "nextFireDate") ? b.nextFireDate() : null; if (!d) continue; const g = Number(d.timeIntervalSince1970()); if (g > nay && (gan === null || g < gan)) gan = g; }
      baoThuc = gan; tinh.bao = ds.length + " báo thức, " + bat_ + " đang bật" + (gan ? ", gần nhất " + gioPhut(gan) : ""); ve();
    });
  }, 20);
}
const hai = n => String(n).padStart(2, "0"), gioPhut = g => { const d = new Date(g * 1000); return hai(d.getHours()) + ":" + hai(d.getMinutes()); };
const baoChu = () => { const con = baoThuc ? baoThuc - Date.now() / 1000 : -1; return con > 0 && con <= 86400 ? gioPhut(baoThuc) : ""; };       // xa hơn một ngày thì chưa hiện, khỏi tưởng nhầm là sáng mai

// ---------------- vị trí, thời tiết ----------------
let quanVi = null, viTri = null, viLuc = 0, viDang = false, noi = null, troi = null, troiLuc = 0, troiDang = false, hongLuc = 0;
function dinhVi(buoc) {                                       // dùng quyền vị trí đã cho app Thời tiết của Apple, vì SpringBoard không có mục riêng trong Cài đặt
  if (viDang || !buoc && Date.now() - viLuc < (viTri ? 1500000 : 300000)) return; const K = cls("CLLocationManager"); if (!K) throw new Error("không có CoreLocation");
  if (!quanVi) { quanVi = K.call("instancesRespondToSelector:", "initWithEffectiveBundleIdentifier:") ? K.alloc().call("initWithEffectiveBundleIdentifier:", "com.apple.weather") : K.alloc().init(); quanVi.setDelegate_(dich); quanVi.setDesiredAccuracy_(3000); }
  viDang = true; viLuc = Date.now(); tinh.troi = "đang hỏi vị trí"; quanVi.requestLocation(); after(40, () => { if (viDang) { viDang = false; if (!viTri) tinh.troi = "chưa có vị trí sau 40 giây"; } });
}
function nhanVi(ds) {
  viDang = false; const l = ds && ds.length ? ds[ds.length - 1] : null; if (!l) return; let a = null; try { a = l.coordinate(); } catch (e) { } let x = a && (Array.isArray(a) ? a : [a.latitude, a.longitude]).map(Number);
  if (!x || !x.every(Number.isFinite)) { const k = /<([+-][\d.]+),\s*([+-][\d.]+)>/.exec(String(l.description())); x = k ? [Number(k[1]), Number(k[2])] : null; } if (!x || Math.abs(x[0]) > 90 || Math.abs(x[1]) > 180) { tinh.troi = "vị trí đọc không được"; return; }
  const moi = x.map(v => Math.round(v * 10) / 10), doi = !viTri || moi.join() !== viTri.join(); viTri = moi; if (doi || !troi) { troiLuc = 0; hoiTroi(); }
}
const noiGhi = () => String(pref("noiO") || "").trim();
function hoiTroi() {
  if (troiDang || !co("hienTroi")) return; const t = noiGhi(); if (Date.now() - hongLuc < 60000) return;
  if (t) { if (!noi || noi.hoi !== t) { troiDang = true; tai("https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&language=vi&name=" + encodeURIComponent(t), (r, loi) => { troiDang = false; const x = r && r.results && r.results[0]; if (!x) { hongLuc = Date.now(); tinh.troi = r ? "không tìm thấy nơi “" + t + "”" : loi; return; } noi = { hoi: t, o: [x.latitude, x.longitude].map(v => Math.round(v * 10) / 10) }; troiLuc = 0; hoiTroi(); }); return; } } else { noi = null; thu("định vị", () => dinhVi(false)); if (!viTri) return; }
  if (Date.now() - troiLuc < 1500000) return; const o = noi ? noi.o : viTri; troiDang = true;
  tai("https://api.open-meteo.com/v1/forecast?latitude=" + o[0].toFixed(1) + "&longitude=" + o[1].toFixed(1) + "&current=temperature_2m,weather_code,is_day", (r, loi) => {
    troiDang = false; const c = r && r.current; if (!c || !Number.isFinite(Number(c.temperature_2m))) { hongLuc = Date.now(); tinh.troi = "Open-Meteo: " + loi; return; }
    troiLuc = Date.now(); troi = { do: Number(c.temperature_2m), ma: Number(c.weather_code), ngay: !!Number(c.is_day), luc: Date.now() }; tinh.troi = Math.round(troi.do) + "°, " + (noi ? "theo “" + noi.hoi + "”" : "theo định vị"); ve();
  });
}
const hinhTroi = t => t.ma <= 1 ? (t.ngay ? "sun.max.fill" : "moon.stars.fill") : t.ma === 2 ? (t.ngay ? "cloud.sun.fill" : "cloud.moon.fill") : t.ma === 3 ? "cloud.fill" : t.ma === 45 || t.ma === 48 ? "cloud.fog.fill" : t.ma >= 95 ? "cloud.bolt.rain.fill" : t.ma >= 71 && t.ma <= 77 || t.ma === 85 || t.ma === 86 ? "cloud.snow.fill" : "cloud.rain.fill";

// ---------------- sóng SIM thứ hai ----------------
// Thanh trạng thái của iOS 27 giữ sẵn dữ liệu cả hai SIM: cellularEntry là SIM đang hiện, secondaryCellularEntry là SIM kia. Không có thì hỏi SBTelephonyManager.
let song = null;                                              // số vạch 0-4, null là không có SIM thứ hai
function docSong() {
  let moi = null, tin = ""; const muc_ = e => e ? Number(e.displayValue()) + (coHam(e, "isEnabled") && !e.isEnabled() ? " (tắt)" : "") + (coHam(e, "status") ? "/" + Number(e.status()) : "") : "không";
  for (const fg of thanh.allObjects()) {
    let d = null; for (let v = fg, i = 0; v && i < 5 && !d; v = v.superview(), i++) for (const h of ["currentAggregatedData", "currentData"]) if (!d && coHam(v, h)) { const k = v.call(h); if (k && coHam(k, "secondaryCellularEntry")) d = k; }
    if (!d) continue; const e = d.secondaryCellularEntry(); tin = "SIM đang hiện " + muc_(coHam(d, "cellularEntry") ? d.cellularEntry() : null) + ", SIM kia " + muc_(e); if (e && coHam(e, "displayValue") && !(coHam(e, "isEnabled") && !e.isEnabled())) { moi = Number(e.displayValue()); break; }
  }
  if (moi === null) try {
    const K = cls("SBTelephonyManager"), q = K ? K.sharedTelephonyManager() : null; for (const o of [q, coHam(q, "telephonyStateProvider") ? q.telephonyStateProvider() : null]) { if (!coHam(o, "slot1SubscriptionInfo") || !coHam(o, "slot2SubscriptionInfo")) continue;
      const a = o.slot1SubscriptionInfo(), b = o.slot2SubscriptionInfo(), co2 = k => k && coHam(k, "signalStrengthBars") && String(coHam(k, "operatorName") && k.operatorName() || "") !== ""; if (co2(a) && co2(b)) { const phu = coHam(a, "isPreferredForDataConnections") && !a.isPreferredForDataConnections() ? a : b; moi = Number(phu.signalStrengthBars()); tin += "; hỏi tổng đài: " + moi; } break; }
  } catch (e) { tin += "; " + e; }
  moi = moi === null || !Number.isFinite(moi) ? null : Math.max(0, Math.min(4, Math.round(moi))); tinh.song = tin || "thanh trạng thái không có dữ liệu SIM"; if (moi !== song) { song = moi; ve(); }
}
const songLai = () => { if (co("hienSong")) try { docSong(); } catch (e) { tinh.song = "lỗi: " + e; ghi("sóng: " + e); } };

// ---------------- vẽ ----------------
const NHAN = "STUIStatusBarStringView", LOP = 730600, MUC = ["Troi", "Bao", "W", "Do"];
const mau = hex => cls("UIColor").colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, 1), CAM = mau("FF9F0A"), LUC = mau("30C552"), DO = mau("FF453A");
const thanh = cls("NSHashTable").weakObjectsHashTable(); const khoHinh = new Map();       // thanh: các thanh trạng thái đã gắn, không giữ chúng sống
function hinh(ten, to) { const k = ten + to; if (!khoHinh.has(k)) { if (khoHinh.size > 40) khoHinh.clear(); khoHinh.set(k, cls("UIImage").systemImageNamed_withConfiguration_(ten, cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(to, 6))); } return khoHinh.get(k); }
const huong = () => { try { const o = Number(may().activeInterfaceOrientation()); return o >= 1 && o <= 4 ? o : 1; } catch (e) { return 1; } };
function noiDung() {                                          // mỗi mục: [hình, chữ, màu hình]; null là không hiện
  const mauBat = co("mauIcon"), t = co("hienTroi") && troi && Date.now() - troi.luc < 10800000 ? troi : null, b = co("hienBao") ? baoChu() : "", n = co("hienDo") ? pin.do : null, w = co("hienW") && pin.sac && pin.w > 0 ? pin.w : 0;
  return [t ? [hinhTroi(t), (Math.round(t.do) || 0) + "°", null] : null, b ? ["alarm.fill", b, mauBat ? CAM : null] : null, w ? ["bolt.fill", (w < 9.95 ? w.toFixed(1) : Math.round(w)) + "W", mauBat ? LUC : null] : null,
    n !== null ? [n >= 38 ? "thermometer.high" : "thermometer.medium", Math.round(n) + "°", mauBat && n >= 42 ? DO : mauBat && n >= 38 ? CAM : null] : null];       // pin nóng thì đổi màu
}
// Tâm của từng mục khi chưa dời. Trái: giữa đảo và cụm pin. Phải: sát mép. Hai mục cùng bên thì xếp hai hàng, còn một thì nằm giữa.
function tam(nd, W) { const t = W * 0.716, p = W * 0.924, hang = (a, b) => a && b ? [26, 41] : [33.5, 33.5], [y0, y1] = hang(nd[0], nd[1]), [y2, y3] = hang(nd[2], nd[3]); return [[t, y0], [t, y1], [p, y2], [p, y3]]; }
function veVao(fg, nd, m) {
  let lop = fg.viewWithTag_(LOP); const b = fg.bounds(), W = b[2]; if (!bat || W < 300 || huong() !== 1) { if (lop) lop.setHidden_(true); return; }
  if (!lop) { if (!m) return; lop = cls("UIView").alloc().initWithFrame_([0, 0, W, 60]); lop.setTag_(LOP); lop.setUserInteractionEnabled_(false); for (let i = 0; i < 4; i++) { const h = cls("UIImageView").alloc().init(), l = cls("UILabel").alloc().init(); h.setTag_(LOP + 10 + i); h.setContentMode_(1); l.setTag_(LOP + 20 + i); lop.addSubview_(h); lop.addSubview_(l); } for (let i = 0; i < 4; i++) { const c = cls("UIView").alloc().init(); c.setTag_(LOP + 30 + i); c.setHidden_(true); lop.addSubview_(c); } fg.addSubview_(lop); ghi("đã gắn vào thanh trạng thái rộng " + W); }
  lop.setHidden_(false); const to = so("co", 11), phong = cls("UIFont").systemFontOfSize_weight_(to, 0.3), cho = tam(nd, W), dao = khungDao();
  nd.forEach((x, i) => {
    const h = lop.viewWithTag_(LOP + 10 + i), l = lop.viewWithTag_(LOP + 20 + i); if (m) l.setTextColor_(m); let an = !x; if (x) {       // tô cả mục đang ẩn, lát nữa hiện ra là đúng màu
      l.setFont_(phong); l.setText_(x[1]); const s = l.sizeThatFits_([200, 40]), w = Math.ceil(s[0]), c = Math.ceil(s[1]), a = hinh(x[0], to - 1.5); h.setImage_(a); const k = a ? a.size() : [0, 0], iw = Math.ceil(k[0]), ih = Math.ceil(k[1]), tong = iw + 2 + w;
      const x0 = cho[i][0] + so("x" + MUC[i], 0) - tong / 2, y = cho[i][1] + so("y" + MUC[i], 0); h.setFrame_([x0, y - ih / 2, iw, ih]); l.setFrame_([x0 + iw + 2, y - c / 2, w, c]);
      an = dao.some(d => x0 < d[0] + d[2] - 1 && x0 + tong > d[0] + 1 && y - c / 2 < d[1] + d[3] - 1 && y + c / 2 > d[1] + 1);       // đảo nở ra che mất thì ẩn
      const mh = x[2] || l.textColor(); if (mh) h.setTintColor_(mh);
    } h.setHidden_(an); l.setHidden_(an);
  });
  veSong(lop, W, m, dao);
}
const CHAM = [[-7.7, 0], [-2.55, 2.1], [2.55, 2.1], [7.7, 0]];       // bốn chấm nằm theo vòng cung, ngay trên bốn chấm của DuoBar (đo từ ảnh chụp máy 440 điểm)
function veSong(lop, W, m, dao) {
  const c0 = so("coSong", 2.5), x0 = W - 74.2 + so("xSong", 0), y0 = 42.9 + so("ySong", 0), an = !co("hienSong") || song === null || dao.some(d => x0 - 9 < d[0] + d[2] && x0 + 9 > d[0] && y0 < d[1] + d[3] && y0 > d[1]), tl = c0 / 2.5;
  CHAM.forEach(([x, y], i) => { const c = lop.viewWithTag_(LOP + 30 + i); c.setHidden_(an); if (m) c.setBackgroundColor_(m); if (an) return; c.setFrame_([x0 + x * Math.max(1, tl * 0.85) - c0 / 2, y0 + y - c0 / 2, c0, c0]); c.layer().setCornerRadius_(c0 / 2); c.setAlpha_(i < song ? 1 : 0.32); });
}
let veHen = false;
function ve() { if (veHen) return; veHen = true; after(0.03, () => { veHen = false; thu("vẽ", () => { const nd = noiDung(); for (const fg of thanh.allObjects()) veVao(fg, nd, null); }); }); }

// Màu chữ là màu iOS tính cho thanh trạng thái theo nền. iOS báo dồn dập mỗi lần đổi app: gom lại làm một lần.
let gom = [], gomHen = false;
function chaCua(nhan) { const c = nhan.superview(), F = cls("STUIStatusBarForegroundView"); if (!c) return null; if (F) { for (let v = c, i = 0; v && i < 4; v = v.superview(), i++) if (v.isKindOfClass_(F)) return v; } return c; }
function ganVao(nhan, m) {
  const fg = chaCua(nhan), w = nhan.window(); if (!fg || !w) return; const CC = cls("SBControlCenterWindow"); if (CC && w.isKindOfClass_(CC)) return; if (fg.bounds()[2] < 300) return; thanh.addObject_(fg); veVao(fg, noiDung(), m || nhan.textColor());
}
function laMau(a) { const c = a && coHam(a, "textColor") ? a.valueForKey_("textColor") : null; return c && c.isKindOfClass_(cls("UIColor")) ? c : null; }
const coThanh = hook(NHAN, "applyStyleAttributes:", (nhan, orig, a) => {
  orig(); if (!bat) return; gom.push([nhan, a]); if (gom.length > 24) gom.shift(); if (gomHen) return; gomHen = true;
  after(0.06, () => { gomHen = false; const ds = gom; gom = []; thu("đổi màu", () => { const xong = []; for (const [n, k] of ds.reverse()) { const c = chaCua(n); if (!c || xong.some(x => x.isEqual_(c))) continue; xong.push(c); ganVao(n, laMau(k)); } }); });
});
if (coThanh === false) throw new Error("iOS này không có " + NHAN);
const quet = () => thu("tìm thanh trạng thái", () => { const xong = []; for (const n of views(NHAN)) { const c = chaCua(n); if (!c || xong.some(x => x.isEqual_(c))) continue; xong.push(c); ganVao(n, null); } });

// ---------------- đảo ----------------
let daoS = [], daoLuc = 0, daoCu = "", daoThay = false;
function khungDao() {
  if (Date.now() - daoLuc > (daoThay ? 10000 : 60000) && !daoS.some(v => thu("đảo", () => !!v.window(), false))) { daoLuc = Date.now(); daoS = thu("tìm đảo", () => views("SBSystemApertureContainerView"), []) || []; if (daoS.length) daoThay = true; } const ra = [];       // máy không có đảo thì lâu lâu mới tìm lại
  for (const v of daoS) try { if (!v.window()) continue; let an = false; for (let k = v, i = 0; k && i < 5; k = k.superview(), i++) if (k.isHidden() || k.alpha() < 0.05) { an = true; break; } if (an) continue; const r = v.convertRect_toView_(v.bounds(), null); if (r[2] >= 30 && r[3] >= 10 && r[2] <= 460 && r[3] <= 400 && r[1] >= 0 && r[1] < 90) ra.push(r); } catch (e) { } return ra;
}
every(1, () => { if (!bat) return; const k = huong() + "|" + khungDao().map(r => r.map(Math.round).join()).join("|"); if (k !== daoCu) { daoCu = k; ve(); } });

// ---------------- dòng kiểm tra ----------------
let tb = null, tbChu = null, lanBao = 0;
function bao(chu) {
  const c = may().windowSceneManager().activeDisplayWindowScene(); if (!c) return; if (!tb) { tb = cls("UIWindow").alloc().initWithWindowScene_(c); tb.setWindowLevel_(1103); tb.setUserInteractionEnabled_(false); tb.setBackgroundColor_(mau("23252C")); tb.layer().setCornerRadius_(18); tb.setClipsToBounds_(true); tbChu = cls("UILabel").alloc().init(); tbChu.setNumberOfLines_(0); tbChu.setFont_(cls("UIFont").systemFontOfSize_weight_(14, 0)); tbChu.setTextColor_(mau("FFFFFF")); tb.addSubview_(tbChu); } else if (!c.isEqual_(tb.windowScene())) tb.setWindowScene_(c);
  const W = c.screen().bounds()[2], w = Math.min(W - 40, 380), lan = ++lanBao; tbChu.setText_(chu); const s = tbChu.sizeThatFits_([w - 32, 500]), h = Math.ceil(s[1]); tb.setFrame_([(W - w) / 2, 72, w, h + 26]); tbChu.setFrame_([16, 13, w - 32, h]); tb.setHidden_(false); after(12, () => { if (lan === lanBao) tb.setHidden_(true); });
}
function kiemTra() { pinLai(); songLai(); if (!viTri && !noiGhi()) thu("định vị", () => dinhVi(true)); const doi = !troi && !noiGhi(); after(doi ? 3 : 0.02, () => thu("kiểm tra", () => { const d = khungDao(); bao("0xInfo 0.1\nThời tiết: " + tinh.troi + "\nBáo thức: " + tinh.bao + "\nPin: " + tinh.pin + "\nSóng SIM 2: " + tinh.song + "\nThanh trạng thái: " + thanh.allObjects().length + ", đảo: " + (d.map(r => r.map(Math.round).join(" ")).join(" | ") || "không thấy")); })); }

// ---------------- chạy ----------------
const Dich = newClass("OxInfoTarget", "UIView", {
  "locationManager:didUpdateLocations:": ["v32@0:8@16@24", (self, orig, q, ds) => { thu("nhận vị trí", () => nhanVi(ds)); }],
  "locationManager:didFailWithError:": ["v32@0:8@16@24", (self, orig, q, e) => { viDang = false; if (!viTri) tinh.troi = "định vị lỗi: " + thu("lỗi vị trí", () => e.domain() + " " + e.code(), "?") + ". Bật quyền vị trí cho app Thời tiết, hoặc ghi tên nơi ở"; log("0xInfo: " + tinh.troi); }],
});
const dich = Dich.alloc().init();
function pinLai() { try { docPin(); } catch (e) { tinh.pin = "lỗi: " + e; ghi("pin: " + e); } ve(); }
let nhip = 0;
every(5, () => { if (!bat) return; nhip++; songLai(); if (pin.sac || nhip % 3 === 0) pinLai(); if (Date.now() - baoLuc > 60000) { try { docBao(); } catch (e) { baoLuc = Date.now(); tinh.bao = "lỗi: " + e; ghi("báo thức: " + e); } } if (nhip % 6 === 0) thu("thời tiết", hoiTroi); if (nhip % 12 === 0) quet(); });
for (const t of ["com.apple.system.powersources.attach", "com.apple.system.powersources.source"]) onPost(t, () => { if (bat) after(1, pinLai); });       // cắm, rút sạc: đổi ngay
hook("SpringBoard", "frontDisplayDidChange:", (self, orig) => { orig(); if (bat && Date.now() - baoLuc > 1500) after(0.5, () => { try { docBao(); } catch (e) { tinh.bao = "lỗi: " + e; } }); });       // vừa rời app Đồng hồ: báo thức có thể đã đổi
let ktCu = pref("kiemTra"), noiCu = noiGhi();
onPrefs(() => { const k = pref("kiemTra"); if (k !== ktCu) { ktCu = k; after(0.3, () => thu("kiểm tra", kiemTra)); } const n = noiGhi(); if (n !== noiCu) { noiCu = n; noi = null; troiLuc = 0; hongLuc = 0; after(1.5, () => { if (noiGhi() === n) thu("thời tiết", hoiTroi); }); } thu("báo thức", docBao); thu("thời tiết", hoiTroi); songLai(); ve(); });
onSwitch(on => { bat = !!on; if (on) { pinLai(); quet(); songLai(); } else thu("tắt", () => { for (const fg of thanh.allObjects()) { const l = fg.viewWithTag_(LOP); if (l) l.removeFromSuperview(); } if (tb) tb.setHidden_(true); }); });
pinLai(); quet(); songLai(); after(1, () => { try { docBao(); } catch (e) { tinh.bao = "lỗi: " + e; ghi("báo thức: " + e); } thu("thời tiết", hoiTroi); });
log("0xInfo 0.1: đã chạy");
