// 0xInfo 0.9.5 - thời tiết, báo thức kế tiếp, nhiệt độ pin và số W sạc trên thanh trạng thái. GPLv3.
// Cách gắn vào thanh trạng thái và lấy màu theo nền: như NetHUD của 34306 (https://github.com/34306/jinsb) và 0xLunar.
// Cách tải thời tiết: học từ WeatherLock của YV5B0. Cách đo đảo: học từ DittoLink (https://github.com/project-dy/jinsb-repo). Đều GPLv3.
// Thời tiết: số đo thật của trạm sân bay gần nhất (METAR, aviationweather.gov của Cơ quan Thời tiết Mỹ), chỉ nhận một khung rộng quanh chỗ bạn đứng, mỗi chiều khoảng 60 km.
// Trong 30 km không có trạm thì dùng Open-Meteo.com (CC BY 4.0), chỉ nhận tọa độ làm tròn 0,1 độ (khoảng 10 km) hoặc tên nơi bạn tự ghi.
// Tên phường, tỉnh: BigDataCloud.com, nhận tọa độ làm tròn khoảng 10 m, chỉ khi bật dòng vị trí;
// nơi đó không trả lời thì hỏi bản đồ của Apple có sẵn trong iOS. Ngoài ra không gửi gì đi đâu.
if (typeof newClass !== "function" || typeof onPost !== "function" || typeof __jinsb === "undefined") throw new Error("0xInfo cần jinsb 2.4.0 trở lên, và “Stay without jinsb” phải bật");
const daGhi = {}; const ghi = chu => { if (daGhi[chu]) return; daGhi[chu] = true; log("0xInfo: " + chu); }, thu = (viec, fn, hong = null) => { try { return fn(); } catch (e) { ghi(viec + ": " + e); return hong; } };
const T = __jinsb.tools, C = T.C, may = () => cls("UIApplication").sharedApplication(), coHam = (o, s) => !!o && !!o.call("respondsToSelector:", s), so = (k, md) => { const n = Number(pref(k)); return pref(k) === null || !Number.isFinite(n) ? md : n; }, co = k => pref(k) !== false;
let bat = true; const tinh = { troi: "chưa có", bao: "chưa có", pin: "chưa có", vi: "chưa có" };       // tình trạng từng nguồn, để xem khi bấm Kiểm tra

// ---------------- chạy nền: việc có thể chậm thì để hàng đợi làm, SpringBoard không phải đứng chờ ----------------
let hangDoi = null;
function nen(dich, ham, kem, xong, cho = 40) {
  const op = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", dich, ham, kem); if (!hangDoi) hangDoi = cls("NSOperationQueue").alloc().init(); hangDoi.addOperation_(op); let lan = 0;
  const xem = () => { if (!op.isFinished()) { if (++lan < cho) after(0.5, xem); else xong(null, "chờ quá lâu"); return; } let r = null, loi = ""; try { r = op.result(); } catch (e) { loi = String(e); } xong(r, loi); }; after(0.2, xem);
}
function tai(url, xong) { nen(cls("NSData"), "dataWithContentsOfURL:", cls("NSURL").URLWithString_(url), (d, loi) => { let k = null; if (d) k = thu("đọc thời tiết", () => { const t = String(cls("NSString").alloc().call("initWithData:encoding:", d, 4) || "").trim(); return t ? JSON.parse(t) : null; }); xong(k, loi || "không có mạng", !!d); }, 60); }

// ---------------- pin ----------------
// iOS 27 không còn để nhiệt độ ngay ở AppleSmartBattery nữa, nên dò lần lượt: bộ quản lý pin, khối pin bên dưới, rồi cảm biến của chip đo pin.
// Gọi hàm C chỉ với số nguyên, và tham số đầu phải khác 0.
let cong = 0n, pin = { do: null, w: 0, sac: false }, nhietTu = "", camBien = null, camTin = "chưa dò cảm biến", camLuc = 0; const mayP = {}, khoaP = {}, khoa_ = ten => (khoaP[ten] = khoaP[ten] || T.keep(ten)).p;
function atobNho(t) { const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", ra = []; let g = 0, n = 0; for (const c of t) { const i = B.indexOf(c); if (i < 0) continue; g = g << 6 | i; n += 6; if (n >= 8) { n -= 8; ra.push(g >> n & 255); } } return ra; }
function moCong() {
  if (cong) return; const o = cls("NSMutableData").dataWithLength_(16), ok = T.keep(T.unwrap(o)), cho = T.m(ok.p, "mutableBytes"); let loi = ""; if (!cho) throw new Error("không có chỗ nhớ");
  for (const ham of ["IOMasterPort", "IOMainPort"]) { if (cong) break; try { const kq = C(ham, C("mach_host_self") & 0xffffffffn, cho) & 0xffffffffn; if (kq === 0n) { const b = atobNho(String(o.base64EncodedStringWithOptions_(0))); cong = BigInt((b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0); } else loi = ham + " " + kq; } catch (e) { loi = String(e); } } if (!cong) throw new Error("không có cổng IOKit, " + loi);
}
function mayPin(ten) { if (mayP[ten] === undefined) { const tim = C("IOServiceMatching", T.mem(ten)); mayP[ten] = tim ? C("IOServiceGetMatchingService", cong, tim) & 0xffffffffn : 0n; } return mayP[ten]; }       // hàm này tự nhả tim
const nha = (p, fn) => { if (!p) return null; try { return fn(p); } finally { C("CFRelease", p); } };
const docKhoa = (ten, khoa) => { const m = mayPin(ten); return m ? nha(C("IORegistryEntryCreateCFProperty", m, khoa_(khoa), 0n, 0n), p => T.nativeAt(p)) : null; };
const soTu = v => { const n = Number(v); return Number.isFinite(n) ? (n > 9e18 ? n - 18446744073709551616 : n) : 0; }, trongDs = (d, k) => { try { return d ? soTu(typeof d.objectForKey_ === "function" && !(k in d) ? d.objectForKey_(k) : d[k]) : 0; } catch (e) { return 0; } };
const doDung = t => t > 500 && t < 9000 ? t / 100 : null;     // phần trăm độ C: 3120 là 31,2
const BA = ["AppleSmartBattery", "AppleSmartBatteryPack", "IOPMPowerSource"];
function nhietMay() {
  for (const ten of [...BA.filter(x => x === nhietTu), ...BA.filter(x => x !== nhietTu)]) { let t = doDung(soTu(docKhoa(ten, "Temperature"))); if (t === null) { const d = docKhoa(ten, "BatteryData"); for (const k of ["Temperature", "VirtualTemperature"]) if (t === null) t = doDung(trongDs(d, k)); } if (t !== null) return [t, ten]; } return null;
}
// Cảm biến “gas gauge battery”. Hàm trả số thực không gọi được từ đây, nên lấy bản số nguyên: đúng tới từng độ.
function timCam() {
  if (camBien) return camBien; if (camLuc && Date.now() - camLuc < 300000) return null; camLuc = Date.now(); const k = C("IOHIDEventSystemClientCreate", C("CFAllocatorGetDefault")); if (!k) throw new Error("không mở được hệ cảm biến"); const loc = T.keep({ PrimaryUsagePage: 0xff00, PrimaryUsage: 5 }); C("IOHIDEventSystemClientSetMatching", k, loc.p);
  const ds = C("IOHIDEventSystemClientCopyServices", k), n = ds ? Number(C("CFArrayGetCount", ds)) : 0, ra = []; for (let i = 0; i < Math.min(n, 200); i++) { const v = C("CFArrayGetValueAtIndex", ds, BigInt(i)), doc = ten => nha(C("IOHIDServiceClientCopyProperty", v, khoa_(ten)), p => T.nativeAt(p)), ten = String(doc("Product") || ""); if (/gas gauge|batt/i.test(ten)) ra.push({ v, ten, cho: soTu(doc("LocationID")) }); }
  camTin = n + " cảm biến, " + ra.length + " của pin"; if (!ra.length) { if (ds) C("CFRelease", ds); C("CFRelease", k); return null; } const te = ra.filter(x => x.cho !== 0x54473042); camBien = { k, ds, ra: te.length ? te : ra }; return camBien;       // TG0B là mạch của pin, lúc sạc nóng hơn lõi pin nhiều, nên bỏ nếu còn cái khác
}
function nhietCam() {
  const c = timCam(); if (!c) return null; const so_ = []; for (const x of c.ra) { const n = nha(C("IOHIDServiceClientCopyEvent", x.v, 15n, 0n, 0n), e => Number(BigInt.asIntN(64, C("IOHIDEventGetIntegerValue", e, 15n << 16n)))); if (n === null) continue; const d = Math.abs(n) > 1000 ? n / 65536 : n; if (d > 5 && d < 90) so_.push(d); } if (!so_.length) return null; so_.sort((a, b) => a - b); return [so_[so_.length >> 1], "cảm biến pin"];
}
function sacThanh() { for (const fg of thanh.allObjects()) for (let v = fg, i = 0; v && i < 5; v = v.superview(), i++) for (const h of ["currentAggregatedData", "currentData"]) { const d = coHam(v, h) ? v.call(h) : null, e = d && coHam(d, "mainBatteryEntry") ? d.mainBatteryEntry() : null; if (e && coHam(e, "state")) { const s = Number(e.state()); return s === 1 || s === 2; } } return false; }
function docPin() {
  let loi = ""; const thuL = fn => { try { return fn(); } catch (e) { loi += (loi ? "; " : "") + e; return null; } }; thuL(moCong);
  const n = nhietTu === "cảm biến pin" ? thuL(nhietCam) || (cong ? thuL(nhietMay) : null) : (cong ? thuL(nhietMay) : null) || thuL(nhietCam), sac = thuL(sacThanh) || cong && !!Number(thuL(() => docKhoa("AppleSmartBattery", "ExternalConnected"))) || false, moi = { do: n ? n[0] : null, w: 0, sac }; if (n) nhietTu = n[1]; let nguon = "";
  if (sac) {
    const d = cong ? thuL(() => docKhoa("AppleSmartBattery", "PowerTelemetryData")) : null, v = cong ? soTu(thuL(() => docKhoa("AppleSmartBattery", "Voltage"))) : 0, a = cong ? soTu(thuL(() => docKhoa("AppleSmartBattery", "InstantAmperage"))) || soTu(thuL(() => docKhoa("AppleSmartBattery", "Amperage"))) : 0, cu = thuL(() => nha(C("IOPSCopyExternalPowerAdapterDetails"), p => T.nativeAt(p)));
    for (const [ten, w] of [["đo ở cổng sạc", trongDs(d, "SystemPowerIn") / 1000], ["đo ở cổng sạc", trongDs(d, "SystemVoltageIn") * trongDs(d, "SystemCurrentIn") / 1e6], ["đo ở pin", v * a / 1e6], ["công suất ghi trên củ sạc", trongDs(cu, "Watts")]]) if (!moi.w && w > 0.3 && w < 250) { moi.w = w; nguon = ", " + w.toFixed(1) + "W (" + ten + ")"; } if (!moi.w) nguon = ", chưa đọc được số W";
  }
  pin = moi; tinh.pin = (n ? n[0].toFixed(1) + "°C (" + n[1] + ")" : "chưa đọc được nhiệt độ; " + BA.map(t => (mayP[t] ? "có " : "không có ") + t).join(", ") + "; " + camTin) + (sac ? ", đang sạc" + nguon : ", không sạc") + (loi ? "; lỗi: " + loi : "");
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
let phien = null, viHong = false, viTri = null, viTron = null, viLuc = 0, noi = null, troi = null, troiLuc = 0, troiDang = false, hongLuc = 0;
const manSang = () => { try { const b = cls("SBBacklightController"), m = coHam(b, "sharedInstanceForMainDisplay") ? b.sharedInstanceForMainDisplay() : b.sharedInstance(); return !!m.screenIsOn(); } catch (e) { return true; } };
const xa = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180));       // mét
const TT = "com.apple.weather", quyenCua = id => thu("quyền vị trí", () => { const K = cls("CLLocationManager"); return coHam(K, "authorizationStatusForBundleIdentifier:") ? Number(K.call("authorizationStatusForBundleIdentifier:", id)) : -1; }, -1);
// Hỏi bằng quyền người dùng đã cho app Thời tiết của Apple. SpringBoard không xin riêng được: Cài đặt chỉ cho chọn "Không" hoặc "Khi tôi chia sẻ".
// App Thời tiết để "Khi sử dụng" thì iOS chỉ cho hỏi lúc app đó mở. Người dùng bật công tắc hoiDong thì trong vài giây hỏi, tweak báo cho iOS là app Thời tiết đang được dùng, xong là thôi.
// Mỗi phiên chỉ cần số chính xác cỡ 100 m (Wi-Fi, trạm sóng là đủ, khỏi bật GPS cho đỡ tốn pin), có là tắt, tối đa 12 giây.
const CHOVI = 12, hoiDong = () => pref("hoiDong") === true;
function dinhVi(buoc) {
  if (phien || !buoc && Date.now() - viLuc < (viHong ? 300000 : viTri ? so("phut", 15) * 60000 - 2500 : 20000)) return; if (!cls("CLLocationManager")) throw new Error("không có CoreLocation");
  viLuc = Date.now(); if (!viTri && !viHong) tinh.vi = "đang hỏi"; moVi(phien = { tot: null, m: null, giu: null, daBao: false, lai: false, cho: "" });
}
function tatVi(p) {                                          // tắt và bỏ luôn bộ định vị, để mũi tên định vị không nằm lại trên thanh trạng thái
  if (!p) return; const m = p.m, g = p.giu; p.m = p.giu = null; if (m) { thu("tắt định vị", () => m.stopUpdatingLocation()); thu("bỏ định vị", () => m.setDelegate_(null)); } if (g) thu("thôi báo đang dùng", () => g.invalidate());
}
function baoDung() {
  const K = cls("CLInUseAssertion"), h = "newAssertionForBundleIdentifier:withReason:"; if (!K || !coHam(K, h) || !K.call("instancesRespondToSelector:", "invalidate")) return null; return K.call(h, TT, "0xInfo");
}
function hetPhien() { const p = phien; phien = null; tatVi(p); }
function hongVi(p, loi) { if (phien !== p) return; hetPhien(); viHong = true; baoHong(loi + (p.daBao ? " dù đã báo đang dùng" : "")); }
function moVi(p) {
  try {
    const K = cls("CLLocationManager"); if (!K.call("instancesRespondToSelector:", "initWithEffectiveBundleIdentifier:")) throw new Error("iOS này không có cách hỏi"); const q = K.alloc().call("initWithEffectiveBundleIdentifier:", TT); q.setDelegate_(dich); q.setDesiredAccuracy_(100); p.m = q;
    if (hoiDong() && manSang() && quyenCua(TT) === 4) { p.giu = thu("báo đang dùng", baoDung); p.daBao = !!p.giu; } const chay = () => { if (phien === p && p.m) try { p.m.startUpdatingLocation(); } catch (e) { hongVi(p, String(e)); } }; if (p.giu) after(0.7, chay); else chay();       // báo rồi thì đợi một chút cho iOS ghi nhận
  } catch (e) { hongVi(p, String(e)); return; }
  after(CHOVI, () => { if (phien !== p) return; if (p.tot) { hetPhien(); tinhVi(); thu("tên phường", hoiNoi); } else hongVi(p, p.cho || "không trả lời"); });
}
function nhanVi(q, ds) {
  const p = phien; if (!p || !p.m || !q || !p.m.isEqual_(q)) return; const l = ds && ds.length ? ds[ds.length - 1] : null; if (!l) return; let a = null; try { a = l.coordinate(); } catch (e) { } let x = a && (Array.isArray(a) ? a : [a.latitude, a.longitude]).map(Number);
  if (!x || !x.every(Number.isFinite)) { const k = /<([+-][\d.]+),\s*([+-][\d.]+)>/.exec(String(l.description())); x = k ? [Number(k[1]), Number(k[2])] : null; } if (!x || Math.abs(x[0]) > 90 || Math.abs(x[1]) > 180) { p.cho = "đọc không được tọa độ"; return; }
  let sai = 0, tuoi = 0; try { sai = Number(l.horizontalAccuracy()); tuoi = Date.now() / 1000 - Number(l.timestamp().timeIntervalSince1970()); } catch (e) { } if (sai < 0 || tuoi > 300) { p.cho = "chỉ có vị trí cũ"; return; }       // số đầu tiên hay là vị trí cũ iOS còn nhớ
  if (p.tot && sai > p.tot) return; p.tot = Math.max(sai, 0.1); viHong = false; viTri = x; viSai = sai; viKhi = Date.now(); tinhVi();
  const tron = x.map(v => Math.round(v * 10) / 10), doi = !viTron || tron.join() !== viTron.join(); viTron = tron; if (doi || !troi || noi) { troiLuc = 0; hoiTroi(); } const du = sai <= 100; if (du) hetPhien(); if (du || !noiDay) hoiNoi();       // chưa có tên thì hỏi liền, có rồi thì đợi số chính xác
}
let viSai = 0, viKhi = 0; const viCu = () => viTri ? ", đang dùng vị trí lúc " + new Date(viKhi).toTimeString().slice(0, 8) : ""; const tinhVi = () => { tinh.vi = (noiDay ? noiDay.ten.join(", ") + noiDay.tu : "đã có, chưa ra tên") + ", sai số " + Math.round(viSai) + " m, lúc " + new Date(viKhi).toTimeString().slice(0, 8) + (viSai > 1000 ? ". Nên bật Vị trí chính xác" : "") + (noiLoi ? "; tên phường: " + noiLoi : ""); };

// ---------------- tên phường, tỉnh ----------------
let noiDay = null, noiCho = null, noiDang = false, noiHong = 0, noiLoi = "";
const gonTinh = t => { t = String(t || "").trim(); if (/^((Thành phố|TP\.?) )?Hồ Chí Minh$/i.test(t) || /^Ho Chi Minh/i.test(t)) return "TP. HCM"; if (/^Thành phố (Hà Nội|Đà Nẵng|Hải Phòng|Cần Thơ|Huế)$/i.test(t)) return t.slice(10); return t.replace(/^Thành phố /i, "TP. ").replace(/^Tỉnh /i, ""); };
function tenNoi(r) {
  const ds = ((r.localityInfo || {}).administrative || []).filter(x => x && Number(x.adminLevel) >= 5).sort((a, b) => a.adminLevel - b.adminLevel), c = ds.length ? ds[ds.length - 1] : null, ta = String(c && c.description || ""), dau = /^phường/i.test(ta) ? "P. " : /^xã/i.test(ta) ? "X. " : /^đặc khu/i.test(ta) ? "ĐK. " : /^thị trấn/i.test(ta) ? "TT. " : "", ten = String(c && c.name || r.locality || r.city || "").trim(), tinh_ = gonTinh(r.principalSubdivision || r.city || r.countryName);
  if (!ten) return null; const t1 = /^(Phường|Xã|Thị trấn) /i.test(ten) ? ten.replace(/^Phường /i, "P. ").replace(/^Xã /i, "X. ").replace(/^Thị trấn /i, "TT. ") : dau + ten; return gonTinh(ten) === tinh_ ? [tinh_] : [t1, tinh_].filter(Boolean);
}
let hoiGiu = null; const gonPhuong = t => String(t || "").trim().replace(/^Phường /i, "P. ").replace(/^Xã /i, "X. ").replace(/^Thị trấn /i, "TT. ").replace(/^Đặc khu /i, "ĐK. ");
function hoiApple(o, xong) {                                  // dự phòng; khối trả lời có hai tham số nên gửi thẳng bằng địa chỉ
  const g = cls("CLGeocoder").alloc().init(), l = cls("CLLocation").alloc().initWithLatitude_longitude_(o[0], o[1]), n = cls("NSLocale").alloc().initWithLocaleIdentifier_("vi_VN"), giu = [g, l, n].map(x => T.keep(T.unwrap(x))); let roi = false; const het = (t, loi) => { if (roi) return; roi = true; hoiGiu = null; xong(t, loi); };
  const b = T.block((ds, e) => { after(0.02, () => thu("bản đồ Apple", () => { const p = ds && ds.length ? T.wrap(ds[0]) : null, doc = h => p && coHam(p, h) ? String(p.call(h) || "").trim() : ""; if (!p) { het(null, "bản đồ Apple không trả lời"); return; } const phuong = gonPhuong(doc("subLocality") || doc("locality")), tinh_ = gonTinh(doc("administrativeArea") || doc("locality")); het(phuong ? gonTinh(phuong) === tinh_ ? [tinh_] : [phuong, tinh_].filter(Boolean) : null, "bản đồ Apple không có tên ở đây"); })); return undefined; }, "@@");
  hoiGiu = [giu, b, g, l, n]; T.m(giu[0].p, "reverseGeocodeLocation:preferredLocale:completionHandler:", giu[1].p, giu[2].p, b.p); after(20, () => het(null, "bản đồ Apple chờ quá lâu"));
}
function hoiNoi() {                                           // chỉ hỏi khi đã lệch hơn 25 m kể từ lần hỏi trước
  if (noiDang || !viTri || !co("hienNoi") || Date.now() - noiHong < 20000 || noiDay && xa(noiCho, viTri) < 25) return; const o = viTri; noiDang = true;
  tai("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + o[0].toFixed(4) + "&longitude=" + o[1].toFixed(4) + "&localityLanguage=vi", (r, loi) => {
    const t = r ? thu("tên phường", () => tenNoi(r)) : null, nhan = (ten, tu) => { noiDang = false; noiLoi = ""; noiDay = { ten, tu }; noiCho = o; tinhVi(); ve(); if (viTri !== o) hoiNoi(); }; if (t) { nhan(t, ""); return; } const l1 = "BigDataCloud " + (r ? "không có tên ở đây" : loi), hongCa = l2 => { noiDang = false; noiHong = Date.now(); noiLoi = l1 + ", " + l2; tinhVi(); };
    try { hoiApple(o, (ten, l2) => { if (ten) nhan(ten, " (bản đồ Apple)"); else hongCa(l2); }); } catch (e) { hongCa(String(e)); }
  });
}
const noiGhi = () => String(pref("noiO") || "").trim();
const QUYEN = ["chưa hỏi lần nào", "bị giới hạn", "đang tắt", "Luôn luôn", "Khi dùng ứng dụng"];
function viLoi(q, e) {
  const p = phien; if (!p || !p.m || !p.m.isEqual_(q)) return; const ma = thu("lỗi vị trí", () => e.domain() + " " + e.code(), "?"); if (/ 0$/.test(ma)) { p.cho = "chưa bắt được vị trí"; return; } if (p.tot) { hetPhien(); thu("tên phường", hoiNoi); return; } if (p.giu && !p.lai) { p.lai = true; after(2, () => { if (phien === p && p.m) thu("hỏi lại vị trí", () => { p.m.stopUpdatingLocation(); p.m.startUpdatingLocation(); }); }); return; } hongVi(p, / 1$/.test(ma) ? "bị từ chối" : ma);       // lỗi 0 là chưa bắt được, iOS còn tìm tiếp; vừa báo đang dùng mà bị từ chối thì thử thêm một lần
}
function baoHong(chu) {                                       // nói rõ đang thiếu gì, rồi dùng nơi ghi sẵn nếu có
  const q = quyenCua(TT); tinh.vi = "không được (" + chu + "). Quyền của app Thời tiết: " + (QUYEN[q] || "không rõ") + (q === 4 ? hoiDong() ? ". Mở app Thời tiết một lần là cập nhật" : ". Mở app Thời tiết một lần là cập nhật, hoặc bật Hỏi vị trí cả khi app Thời tiết đóng" : q === 3 ? "" : ". Vào Dịch vụ định vị cho Thời tiết là Khi sử dụng"); ghi("vị trí: " + tinh.vi); tinh.vi += viCu(); ve(); thu("thời tiết", hoiTroi);
}
function hoiTroi() {
  if (troiDang || !co("hienTroi")) return; if (Date.now() - hongLuc < 60000) return; const t = noiGhi(), gps = co("dinhVi"); 
  if (gps && viTri) noi = null; else if (!t) { tinh.troi = gps ? "đang chờ vị trí" : "chưa ghi nơi xem thời tiết"; return; } else if (gps && !viHong) return;       // định vị trước, không được mới dùng nơi ghi sẵn
  else if (!noi || noi.hoi !== t) { troiDang = true; tai("https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&language=vi&name=" + encodeURIComponent(t), (r, loi) => { troiDang = false; const x = r && r.results && r.results[0]; if (!x) { hongLuc = Date.now(); tinh.troi = r ? "không tìm thấy nơi “" + t + "”" : loi; return; } noi = { hoi: t, o: [x.latitude, x.longitude].map(v => Math.round(v * 10) / 10) }; troiLuc = 0; hoiTroi(); }); return; }
  if (Date.now() - troiLuc < 600000 || !manSang()) return; const o = noi ? noi.o : viTron; troiDang = true;
  const nhan = (x, tu) => { troiDang = false; troiLuc = Date.now(); troi = { ...x, luc: Date.now() }; tinh.troi = Math.round(x.do) + "°, " + tu + (noi ? ", theo “" + noi.hoi + "”" : ""); ve(); };
  hoiTram(o, noi ? noi.o : viTri, t => { if (t) { nhan(t, t.tu); return; } tai("https://api.open-meteo.com/v1/forecast?latitude=" + o[0].toFixed(1) + "&longitude=" + o[1].toFixed(1) + "&current=temperature_2m,weather_code,is_day", (r, loi) => {
    const c = r && r.current; if (!c || !Number.isFinite(Number(c.temperature_2m))) { troiDang = false; hongLuc = Date.now(); tinh.troi = "Open-Meteo: " + loi; return; } nhan({ do: Number(c.temperature_2m), ma: Number(c.weather_code), ngay: !!Number(c.is_day) }, "ước tính của Open-Meteo, gần đây không có trạm đo");
  }); });
}
// Bản tin METAR, ví dụ: METAR VVTS 021000Z 23009KT 9000 SCT024 BKN045 31/24 Q1013 NOSIG. Chỉ đọc phần đo được, bỏ phần dự báo ở sau.
let tramKhong = "", tramKhongLuc = 0;
function hoiTram(o, dung, xong) {
  const k = o.join(); if (k === tramKhong && Date.now() - tramKhongLuc < 21600000) { xong(null); return; }
  tai("https://aviationweather.gov/api/data/metar?format=json&bbox=" + [o[0] - 0.3, o[1] - 0.3, o[0] + 0.3, o[1] + 0.3].map(x => x.toFixed(1)).join(","), (r, loi, toi) => {
    const ds = (Array.isArray(r) ? r : []).map(x => thu("đọc trạm đo", () => docTram(x, dung))).filter(x => x && x.cach < 30000 && x.tuoi > -600000 && x.tuoi < 5400000).sort((a, b) => a.cach - b.cach); if (!ds.length && toi) { tramKhong = k; tramKhongLuc = Date.now() - (Array.isArray(r) && r.length ? 20400000 : 0); } xong(ds[0] || null);       // có trạm mà tin đã cũ thì 20 phút sau hỏi lại
  });
}
function docTram(x, dung) {
  const tin = Object.values(x).find(v => typeof v === "string" && /\b[A-Z]{4} \d{6}Z /.test(v)), a = [Number(x.lat), Number(x.lon)]; if (!tin || !a.every(Number.isFinite)) return null; const tu = tin.slice(tin.search(/\d{6}Z /)).split(/ (?:NOSIG|TEMPO|BECMG|RMK|PROB\d\d)\b/)[0].split(/\s+/), nd = tu.map(v => /^(M?)(\d\d)\/(M?\d\d|\/\/)?$/.exec(v)).find(Boolean), g = tu.map(v => /^(\d\d)(\d\d)(\d\d)Z$/.exec(v)).find(Boolean); if (!nd || !g) return null;
  const n = new Date(Date.now()); let luc = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), Number(g[1]), Number(g[2]), Number(g[3])); if (luc - Date.now() > 86400000 * 3) luc = Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - 1, Number(g[1]), Number(g[2]), Number(g[3]));
  const co_ = re => tu.some(v => re.test(v)), ma = co_(/^[+-]?TS/) ? 95 : co_(/^[+-]?(SH|DR|BL|FZ)?(RA)?(SN|SG|PL)/) ? 73 : co_(/^[+-]?SHRA/) ? 80 : co_(/^\+(DZ|FZ)?RA/) ? 65 : co_(/^-(DZ|FZ)?RA/) ? 61 : co_(/^(DZ|FZ)?RA/) ? 63 : co_(/^[+-]?(FZ)?DZ/) ? 51 : co_(/^(FZ)?FG/) ? 45 : co_(/^(OVC|BKN|VV)\d{3}/) ? 3 : co_(/^SCT/) ? 2 : 0, cach = xa(a, dung);
  return { do: (nd[1] ? -1 : 1) * Number(nd[2]), ma, ngay: coNang(dung, Date.now()), cach, tuoi: Date.now() - luc, tu: "trạm đo sân bay " + (/\b([A-Z]{4}) \d{6}Z/.exec(tin) || [])[1] + " lúc " + new Date(luc).toTimeString().slice(0, 5) + ", cách " + Math.round(cach / 1000) + " km" };
}
function coNang(o, ms) {                                      // mặt trời còn trên đường chân trời không, tính tại máy
  const d = new Date(ms), ng = (ms - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000, b = 2 * Math.PI * (ng - 81) / 364, lech = -23.44 * Math.cos(2 * Math.PI / 365 * (ng + 10)) * Math.PI / 180, gio = (ms % 86400000) / 3600000 + o[1] / 15 + (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60, v = o[0] * Math.PI / 180;
  return Math.asin(Math.sin(v) * Math.sin(lech) + Math.cos(v) * Math.cos(lech) * Math.cos((gio - 12) * Math.PI / 12)) * 180 / Math.PI > -0.83;
}
const hinhTroi = t => t.ma <= 1 ? (t.ngay ? "sun.max.fill" : "moon.stars.fill") : t.ma === 2 ? (t.ngay ? "cloud.sun.fill" : "cloud.moon.fill") : t.ma === 3 ? "cloud.fill" : t.ma === 45 || t.ma === 48 ? "cloud.fog.fill" : t.ma >= 95 ? "cloud.bolt.rain.fill" : t.ma >= 71 && t.ma <= 77 || t.ma === 85 || t.ma === 86 ? "cloud.snow.fill" : "cloud.rain.fill";

// ---------------- vẽ ----------------
const NHAN = "STUIStatusBarStringView", LOP = 730500, MUC = ["Troi", "Bao", "W", "Do", "Noi", "Noi"], CO = { Troi: 12.5, Bao: 11, W: 11, Do: 11, Noi: 8.6 };       // CO: cỡ chữ sẵn có của từng mục
const mau = hex => cls("UIColor").colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, 1), CAM = mau("FF9F0A"), LUC = mau("30C552"), DO = mau("FF453A");
const thanh = cls("NSHashTable").weakObjectsHashTable(); const khoHinh = new Map();       // thanh: các thanh trạng thái đã gắn, không giữ chúng sống
function hinh(ten, to) { const k = ten + to; if (!khoHinh.has(k)) { if (khoHinh.size > 40) khoHinh.clear(); khoHinh.set(k, cls("UIImage").systemImageNamed_withConfiguration_(ten, cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(to, 6))); } return khoHinh.get(k); }
// Icon trời có màu: mây theo màu chữ, mặt trời, mặt trăng và sét vàng, mưa xanh. Chữ tối nghĩa là nền sáng, khi đó dùng màu đậm hơn cho dễ thấy.
function rgb(c) { try { const k = cls("CIColor").alloc().initWithColor_(c), v = [k.red(), k.green(), k.blue()].map(x => Math.round(Number(x) * 20) / 20); return v.every(Number.isFinite) ? v : [1, 1, 1]; } catch (e) { return [1, 1, 1]; } }
function hinhMau(ten, to, c) {
  if (ten === "cloud.fill" || !c) return hinh(ten, to); const p = rgb(c), sang = p[0] + p[1] + p[2] > 1.5, k = "troi" + ten + to + p; if (khoHinh.has(k)) return khoHinh.get(k);
  try {
    if (khoHinh.size > 40) khoHinh.clear(); const V = sang ? mau("FFD60A") : mau("FF9500"), X = sang ? mau("64D2FF") : mau("007AFF"), K = cls("UIImageSymbolConfiguration"), ds = /^(sun|moon)/.test(ten) ? [V, V] : /bolt/.test(ten) ? [c, V, X] : /^cloud\.(sun|moon)/.test(ten) ? [c, V] : /fog/.test(ten) ? [c, c.colorWithAlphaComponent_(0.7)] : [c, X];
    const a = cls("UIImage").systemImageNamed_withConfiguration_(ten, K.configurationWithPointSize_weight_(to, 6).configurationByApplyingConfiguration_(K.configurationWithPaletteColors_(ds))); if (!a) throw new Error("không có hình"); khoHinh.set(k, a); return a;
  } catch (e) { ghi("icon màu: " + e); return hinh(ten, to); }
}
// Icon cục pin có nhiệt kế bên trong, tự vẽ; to là cỡ chữ đi kèm
let veViec = null, khoiVe = null; function hinhPin(to) {
  const k = "pin" + to; if (!khoHinh.has(k)) { const t = to / 11, B = cls("UIBezierPath"); if (!khoiVe) khoiVe = callback(() => { if (veViec) veViec(); });
    veViec = () => { const tron = (x, y, w, h, g) => B.bezierPathWithRoundedRect_cornerRadius_([x * t, y * t, w * t, h * t], g * t); cls("UIColor").blackColor().set(); tron(2.3, 0.6, 2.8, 1.5, 0.6).fill(); const than = tron(0.9, 2, 5.6, 9.4, 1.5); than.setLineWidth_(1.1 * t); than.stroke(); const ong = B.bezierPath(); ong.moveToPoint_([3.7 * t, 4.2 * t]); ong.addLineToPoint_([3.7 * t, 7.8 * t]); ong.setLineWidth_(1.2 * t); ong.setLineCapStyle_(1); ong.stroke(); tron(2.3, 7.25, 2.8, 2.8, 1.4).fill(); };
    try { khoHinh.set(k, cls("UIGraphicsImageRenderer").alloc().initWithSize_([7.4 * t, 12 * t]).imageWithActions_(khoiVe).imageWithRenderingMode_(2)); } catch (e) { ghi("vẽ icon pin: " + e); khoHinh.set(k, hinh("thermometer.medium", to - 1.5)); } finally { veViec = null; } } return khoHinh.get(k);
}
const huong = () => { try { const o = Number(may().activeInterfaceOrientation()); return o >= 1 && o <= 4 ? o : 1; } catch (e) { return 1; } };
let xemT = null; function xemThu() {                            // lần lượt hiện đủ các hình trời rồi trả lại như cũ
  if (xemT || !co("hienTroi")) return; const ds = [["Nắng", 0, 1, 34], ["Trời quang, đêm", 0, 0, 27], ["Ít mây", 2, 1, 33], ["Ít mây, đêm", 2, 0, 28], ["Nhiều mây", 3, 1, 31], ["Sương mù", 45, 1, 22], ["Mưa", 63, 1, 26], ["Mưa giông", 95, 1, 25], ["Tuyết", 73, 1, -2]]; let i = 0;
  const buoc = () => { if (!bat || i >= ds.length) { xemT = null; if (bat) bao("Xem xong"); ve(); return; } const [ten, ma, ngay, nhiet] = ds[i++]; xemT = { do: nhiet, ma, ngay: !!ngay }; bao(i + "/" + ds.length + "  " + ten); ve(); after(2, buoc); }; buoc();
}
function noiDung() {                                          // mỗi mục: [hình, chữ, màu hình]; null là không hiện
  const mauBat = co("mauIcon"), t = co("hienTroi") ? xemT || (troi && Date.now() - troi.luc < 10800000 ? troi : null) : null, b = co("hienBao") ? baoChu() : "", n = co("hienDo") ? pin.do : null, w = co("hienW") && pin.sac && pin.w > 0 ? pin.w : 0;
  const d = co("hienNoi") && co("dinhVi") && !b && noiDay && !(viHong && Date.now() - viKhi > 5400000) ? noiDay.ten : [];       // có báo thức thì nhường chỗ
  return [t ? [hinhTroi(t), (Math.round(t.do) || 0) + "°", null, mauBat] : null, b ? ["alarm.fill", b, mauBat ? CAM : null] : null, w ? ["bolt.fill", (w < 9.95 ? w.toFixed(1) : Math.round(w)) + "W", mauBat ? LUC : null] : null,
    n !== null ? ["pin", Math.round(n) + "°", mauBat && n >= 42 ? DO : mauBat && n >= 38 ? CAM : null] : null, d[0] ? ["", d[0], null] : null, d[1] ? ["", d[1], null] : null];       // pin nóng thì đổi màu
}
// Tâm của từng mục khi chưa dời. Trái: giữa đảo và cụm pin. Phải: sát mép. Hai mục cùng bên thì xếp hai hàng, còn một thì nằm giữa.
function tam(nd, W) {
  const t = W * 0.716, p = W * 0.924, [y2, y3] = nd[2] && nd[3] ? [26, 41] : [33.5, 33.5]; let y0 = 33.5, y1 = 33.5, y4 = 33.5, y5 = 33.5; if (nd[1]) { if (nd[0]) [y0, y1] = [26, 41]; } else if (nd[4]) { const ca = nd[0] ? nd[5] ? [21.5, 34.8, 45] : [26, 41, 0] : nd[5] ? [0, 28.5, 39] : [0, 33.5, 0]; [y0, y4, y5] = ca; } return [[t, y0], [t, y1], [p, y2], [p, y3], [t, y4], [t, y5]];
}
function veVao(fg, nd, m) {
  let lop = fg.viewWithTag_(LOP); const b = fg.bounds(), W = b[2]; if (!bat || W < 300 || huong() !== 1) { if (lop) lop.setHidden_(true); return; }
  if (!lop) { if (!m) return; lop = cls("UIView").alloc().initWithFrame_([0, 0, W, 60]); lop.setTag_(LOP); lop.setUserInteractionEnabled_(false); for (let i = 0; i < 6; i++) { const h = cls("UIImageView").alloc().init(), l = cls("UILabel").alloc().init(); h.setTag_(LOP + 10 + i); h.setContentMode_(1); l.setTag_(LOP + 20 + i); lop.addSubview_(h); lop.addSubview_(l); } fg.addSubview_(lop); ghi("đã gắn vào thanh trạng thái rộng " + W); }
  lop.setHidden_(false); const cho = tam(nd, W), dao = khungDao(), F = cls("UIFont");
  nd.forEach((x, i) => {
    const h = lop.viewWithTag_(LOP + 10 + i), l = lop.viewWithTag_(LOP + 20 + i); if (m) l.setTextColor_(m); let an = !x; if (x) {       // tô cả mục đang ẩn, lát nữa hiện ra là đúng màu
      const m_ = MUC[i], dam = i === 5 ? 0.1 : 0.3; let to = so("co" + m_, CO[m_]) * (i === 5 ? 0.88 : 1); l.setFont_(F.systemFontOfSize_weight_(to, dam)); l.setText_(x[1]); let s = l.sizeThatFits_([200, 40]); const het = Math.max(36, Math.min(60, 2 * (W * 0.716 - W / 2 - 64))) * Math.max(1, to / (CO.Noi * 1.05)); if (i > 3 && s[0] > het) { to = Math.max(6, to * het / s[0]); l.setFont_(F.systemFontOfSize_weight_(to, dam)); s = l.sizeThatFits_([200, 40]); }       // tên dài thì thu chữ cho vừa khe giữa đảo và vòng pin
      const w = Math.ceil(s[0]), c = Math.ceil(s[1]), a = x[0] === "pin" ? hinhPin(to) : x[3] ? hinhMau(x[0], to - 1.5, l.textColor()) : x[0] ? hinh(x[0], to - 1.5) : null; h.setImage_(a); const k = a ? a.size() : [0, 0], iw = Math.ceil(k[0]), ih = Math.ceil(k[1]), ke = a ? 2 : 0, tong = iw + ke + w;
      let x0 = cho[i][0] + so("x" + MUC[i], 0) - tong / 2; for (const d of dao) if (d[2] < 140 && x0 + tong / 2 > d[0] + d[2]) x0 = Math.max(x0, d[0] + d[2] + 1); const y = cho[i][1] + so("y" + MUC[i], 0); h.setFrame_([x0, y - ih / 2, iw, ih]); l.setFrame_([x0 + iw + ke, y - c / 2, w, c]); l.setAlpha_(i === 5 ? 0.75 : 1);
      an = dao.some(d => x0 < d[0] + d[2] - 1 && x0 + tong > d[0] + 1 && y - c / 2 < d[1] + d[3] - 1 && y + c / 2 > d[1] + 1);       // đảo nở ra che mất thì ẩn
      const mh = x[2] || l.textColor(); if (mh) h.setTintColor_(mh);
    } h.setHidden_(an); l.setHidden_(an);
  });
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
let daoThayS = [], daoS = [], daoLuc = 0, daoCu = "", daoThay = false;
function khungDao() {
  if (Date.now() - daoLuc > (daoThay ? 10000 : 60000) && !daoS.some(v => thu("đảo", () => !!v.window(), false))) { daoLuc = Date.now(); daoS = thu("tìm đảo", () => views("SBSystemApertureContainerView"), []) || []; if (daoS.length) daoThay = true; } const ra = [], thay = [];       // máy không có đảo thì lâu lâu mới tìm lại
  for (const v of daoS) try { if (!v.window()) continue; let an = false; for (let k = v, i = 0; k && i < 5; k = k.superview(), i++) if (k.isHidden() || k.alpha() < 0.05) { an = true; break; } if (an) continue; const r = v.convertRect_toView_(v.bounds(), null), W = cls("UIScreen").mainScreen().bounds()[2]; thay.push(r.map(Math.round).join(" ")); if (r[2] >= 60 && r[2] <= W * 0.86 && r[3] >= 24 && r[3] <= 52 && r[1] >= 4 && r[1] < 30 && Math.abs(r[0] + r[2] / 2 - W / 2) < 40) ra.push(r); } catch (e) { } daoThayS = thay; return ra;       // nở to hẳn thì đảo tự đè lên trên, khỏi cần ẩn; khung khác cỡ đó không phải đảo
}
every(1, () => { if (!bat) return; const k = huong() + "|" + khungDao().map(r => r.map(Math.round).join()).join("|"); if (k !== daoCu) { daoCu = k; ve(); } });

// ---------------- dòng kiểm tra ----------------
let tb = null, tbChu = null, lanBao = 0;
// Chữ viết bằng tiếng Việt; khi chọn English, hoặc chọn Theo máy mà máy không dùng tiếng Việt, thì thay từng cụm trước khi hiện. Mỗi lúc chỉ hiện một thứ tiếng.
const TA = [[". Mở app Thời tiết một lần là cập nhật, hoặc bật Hỏi vị trí cả khi app Thời tiết đóng", ". Open Weather once to update, or turn on the switch to ask while it is closed"], [". Vào Dịch vụ định vị cho Thời tiết là Khi sử dụng", ". Set Weather to While Using in Location Services"], ["ước tính của Open-Meteo, gần đây không có trạm đo", "estimated by Open-Meteo, no station nearby"], ["iOS này không cho hỏi danh sách báo thức", "this iOS does not list alarms"], [". Mở app Thời tiết một lần là cập nhật", ". Open Weather once to update"], ["Đang hỏi vị trí, đợi vài giây...", "Asking for the location, a few seconds..."], ["bản đồ Apple không có tên ở đây", "no name here in Apple Maps"], ["iOS này không có MTAlarmManager", "this iOS has no MTAlarmManager"], ["). Quyền của app Thời tiết: ", "). Permission of Weather: "], [". Nên bật Vị trí chính xác", ". Turn on Precise Location"], ["bản đồ Apple không trả lời", "no answer from Apple Maps"], ["chưa ghi nơi xem thời tiết", "no place entered for the weather"], ["Đảo: không trong ", "Island: none in "], ["không thấy khung nào", "no frame found"], ["iOS này không có cách hỏi", "this iOS has no way to ask"], ["công suất ghi trên củ sạc", "rating of the charger"], ["không mở được hệ cảm biến", "cannot open the sensors"], ["bản đồ Apple chờ quá lâu", "Apple Maps timed out"], ["chưa đọc được nhiệt độ; ", "no temperature; "], [", đang dùng vị trí lúc ", ", using the location of "], ["đọc không được tọa độ", "unreadable coordinates"], ["không có cổng IOKit, ", "no IOKit port, "], ["chưa bắt được vị trí", "no location yet"], [" dù đã báo đang dùng", " although reported as in use"], ["không tìm thấy nơi “", "place not found: “"], [", chưa đọc được số W", ", no watts"], ["không có AppleSmart", "no AppleSmart"], ["Thanh trạng thái: ", "Status bar: "], ["đã có, chưa ra tên", "found, no name yet"], ["không có tên ở đây", "no name here"], ["Khi dùng ứng dụng", "While Using"], ["không có báo thức", "no alarms"], ["chưa hỏi lần nào", "not asked yet"], ["chỉ có vị trí cũ", "only an old location"], ["trạm đo sân bay ", "measured at airport "], ["chưa dò cảm biến", "sensors not searched"], ["không có chỗ nhớ", "no memory"], [" (bản đồ Apple)", " (Apple Maps)"], ["đang chờ vị trí", "waiting for the location"], ["Trời quang, đêm", "Clear night"], ["; tên phường: ", "; ward name: "], ["không có mạng", "no connection"], ["không trả lời", "no answer"], ["có AppleSmart", "found AppleSmart"], ["không có IOPM", "no IOPM"], ["đo ở cổng sạc", "measured at the charging port"], ["nhiệt độ pin", "battery temperature"], ["không được (", "failed ("], ["cảm biến pin", "battery sensor"], ["bị giới hạn", "restricted"], ["chờ quá lâu", "timed out"], [", không sạc", ", not charging"], ["Thời tiết: ", "Weather: "], ["Đang hiện: ", "Showing: "], ["không có gì", "nothing"], [" báo thức, ", " alarms, "], [", gần nhất ", ", next "], [" cảm biến, ", " sensors, "], ["Ít mây, đêm", "Partly cloudy night"], [", đang sạc", ", charging"], ["Báo thức: ", "Alarms: "], [", chưa gắn", ", not attached"], ["bị từ chối", "denied"], ["Luôn luôn", "Always"], ["; bị ẩn: ", "; hidden: "], ["thời tiết", "weather"], [", sai số ", ", accuracy "], [" đang bật", " on"], ["Nhiều mây", "Cloudy"], ["Mưa giông", "Thunderstorm"], ["đang tắt", "off"], ["không rõ", "unknown"], ["Vị trí: ", "Location: "], [", khung ", ", frame "], ["báo thức", "alarms"], ["đang hỏi", "asking"], [" m, lúc ", " m, at "], [", theo “", ", for “"], [" của pin", " of the battery"], ["đo ở pin", "measured at the battery"], ["Sương mù", "Fog"], ["Xem xong", "Done"], ["Đang dò, đợi vài giây...", "Searching, a few seconds..."], ["Dò xong: ", "Done: "], [" tệp, ", " files, "], [" cơ sở dữ liệu. Đã chép kết quả, mở khung chat và dán vào là được.", " databases. The result is copied, paste it into the chat."], ["chưa có", "none yet"], ["; lỗi: ", "; error: "], [" trong ", " in "], [", cách ", ", "], ["có IOPM", "found IOPM"], ["phường", "ward"], ["Ít mây", "Partly cloudy"], ["lỗi: ", "error: "], ["Pin: ", "Battery: "], ["Đảo: ", "Island: "], [" lúc ", " at "], ["Tuyết", "Snow"], ["số W", "watts"], ["tỉnh", "city"], ["Nắng", "Sunny"], ["Mưa", "Rain"]];
function motTieng(chu) {
  const k = String(pref("tieng") || ""), anh = /^English/.test(k) || !/^Tiếng Việt/.test(k) && !thu("ngôn ngữ", () => /^vi\b/i.test(String(cls("NSLocale").preferredLanguages()[0])), true); return anh ? TA.reduce((a, [v, e]) => a.split(v).join(e), chu) : chu;
}
function bao(chu) {
  const c = may().windowSceneManager().activeDisplayWindowScene(); if (!c) return; if (!tb) { tb = cls("UIWindow").alloc().initWithWindowScene_(c); tb.setWindowLevel_(1103); tb.setUserInteractionEnabled_(false); tb.setBackgroundColor_(mau("23252C")); tb.layer().setCornerRadius_(18); tb.setClipsToBounds_(true); tbChu = cls("UILabel").alloc().init(); tbChu.setNumberOfLines_(0); tbChu.setFont_(cls("UIFont").systemFontOfSize_weight_(14, 0)); tbChu.setTextColor_(mau("FFFFFF")); tb.addSubview_(tbChu); } else if (!c.isEqual_(tb.windowScene())) tb.setWindowScene_(c);
  const W = c.screen().bounds()[2], w = Math.min(W - 40, 380), lan = ++lanBao; tbChu.setText_(motTieng(chu)); const s = tbChu.sizeThatFits_([w - 32, 500]), h = Math.ceil(s[1]); tb.setFrame_([(W - w) / 2, 72, w, h + 26]); tbChu.setFrame_([16, 13, w - 32, h]); tb.setHidden_(false); after(12, () => { if (lan === lanBao) tb.setHidden_(true); });
}
const TEN = ["thời tiết", "báo thức", "số W", "nhiệt độ pin", "phường", "tỉnh"];
function tinhTrang() {
  const d = khungDao(), nd = noiDung(), fg = thanh.allObjects().find(f => f.window()), lop = fg ? fg.viewWithTag_(LOP) : null, hien = [], an = []; if (lop) nd.forEach((x, i) => { if (x) (lop.isHidden() || lop.viewWithTag_(LOP + 20 + i).isHidden() ? an : hien).push(TEN[i]); });
  return ["Vị trí: " + (co("dinhVi") ? tinh.vi : "đang tắt"), "Thời tiết: " + tinh.troi, "Báo thức: " + tinh.bao, "Pin: " + tinh.pin, "Đang hiện: " + (hien.join(", ") || "không có gì") + (an.length ? "; bị ẩn: " + an.join(", ") : ""), "Thanh trạng thái: " + thanh.allObjects().length + (lop ? ", khung " + lop.frame().map(Math.round).join(" ") : ", chưa gắn"), "Đảo: " + (d.map(r => r.map(Math.round).join(" ")).join(" | ") || "không") + " trong " + (daoThayS.join(" | ") || "không thấy khung nào")];
}
// ---------------- dò chỗ iOS cất số liệu thời tiết ----------------
// Chỉ đọc, chạy khi người dùng gạt công tắc. Kết quả chép vào bộ nhớ tạm để gửi cho người viết tweak; tọa độ chỉ giữ hai số lẻ.
let dangDo = false; const LA = /weather/i;
function doNguon() {
  if (dangDo) return; dangDo = true; const M = cls("NSFileManager").defaultManager(), ra = [], db = [], viec = [], daXem = new Set(); let tep_ = 0;
  const ghiRa = s => { ra.push(String(s).replace(/(-?\d{1,3}\.\d\d)\d+/g, "$1").slice(0, 700)); }, con = p => { const a = thu("liệt kê", () => M.contentsOfDirectoryAtPath_error_(p, null), null); return Array.isArray(a) ? a.map(String) : null; };
  const di = (p, sau, goc) => viec.push(() => {              // liệt kê một thư mục, tối đa 220 tệp
    if (daXem.has(p) || tep_ > 220) return; daXem.add(p); const a = con(p); if (!a) { ghiRa("KHÔNG ĐỌC ĐƯỢC " + p.replace(goc, "…")); return; } for (const t of a.slice(0, 60)) { if (++tep_ > 220) return; const q = p + "/" + t, x = thu("thuộc tính", () => M.attributesOfItemAtPath_error_(q, null), null) || {}, lop = String(x.NSFileType || ""); if (/Directory/.test(lop)) { if (sau > 0) di(q, sau - 1, goc); continue; } const d = x.NSFileModificationDate ? new Date(x.NSFileModificationDate) : null; ghiRa("  " + q.replace(goc, "…") + "  " + (Number(x.NSFileSize) || 0) + (d && !isNaN(d) ? "  " + d.toTimeString().slice(0, 5) + " " + d.getDate() + "/" + (d.getMonth() + 1) : "")); if (/\.(db|sqlite\d?|sqlitedb|store)$/i.test(t)) db.push([q, Number(d) || 0]); }
  }), goc = (ten, p, sau = 5) => { if (!p) return; p = String(p).replace(/\/$/, ""); viec.push(() => ghiRa("[" + ten + "] " + p)); di(p, sau, p); };
  viec.push(() => { for (const p of ["/var/mobile/Library", "/var/mobile/Library/Caches", "/var/mobile/Library/Application Support", "/var/mobile/Library/HTTPStorages", "/var/mobile/Library/Preferences", "/var/db", "/private/var/folders"]) { const a = con(p); if (!a) continue; for (const t of a) if (LA.test(t)) { if (/\.plist$/.test(t)) ghiRa("[tệp] " + p + "/" + t); else goc("thư mục", p + "/" + t); } } });
  viec.push(() => thu("app", () => { const x = cls("LSApplicationProxy").applicationProxyForIdentifier_("com.apple.weather"); if (coHam(x, "dataContainerURL") && x.dataContainerURL()) goc("app", x.dataContainerURL().path()); const g = coHam(x, "groupContainerURLs") ? x.groupContainerURLs() : null; for (const k of Object.keys(g || {})) goc("nhóm " + k, g[k].path()); for (const y of (coHam(x, "plugInKitPlugins") ? x.plugInKitPlugins() : null) || []) { const u = coHam(y, "dataContainerURL") ? y.dataContainerURL() : null; if (u) goc("phần phụ " + y.bundleIdentifier(), u.path(), 7); } }));
  for (const noi of ["/var/mobile/Containers/Data/InternalDaemon", "/var/mobile/Containers/Shared/AppGroup", "/var/containers/Shared/SystemGroup", "/var/containers/Data/System"]) viec.push(() => {
    const a = con(noi); ghiRa("[" + noi.split("/").slice(-1)[0] + "] " + (a ? a.length + " thư mục" : "không đọc được")); for (let i = 0; a && i < a.length; i += 15) { const lo = a.slice(i, i + 15); viec.push(() => { for (const t of lo) { const d = thu("nhãn", () => cls("NSDictionary").dictionaryWithContentsOfFile_(noi + "/" + t + "/.com.apple.mobile_container_manager.metadata.plist"), null), id = d ? String(d.MCMMetadataIdentifier || "") : ""; if (LA.test(id)) goc(id, noi + "/" + t); } }); }
  });
  const xong = () => { ghiRa("[lớp] " + ["WATodayModel", "WFWeatherStoreService", "WFServiceConnection", "WFForecastRequest", "CLInUseAssertion"].map(t => t + " " + (cls(t) ? "có" : "không")).join(", ")); let n = 0; const moi = db.sort((a, b) => b[1] - a[1]).slice(0, 8), lam = () => { if (n < moi.length) { const q = moi[n++][0]; try { xemDb(M, q, ghiRa); } catch (e) { ghiRa("MỞ KHÔNG ĐƯỢC " + q.split("/").pop() + ": " + e); } after(0.05, lam); return; } dangDo = false; const chu = ("0xInfo dò nguồn, iOS " + cls("UIDevice").currentDevice().systemVersion() + "\n" + ra.join("\n")).slice(0, 14000); log(chu); thu("chép", () => cls("UIPasteboard").generalPasteboard().setString_(chu)); bao("Dò xong: " + tep_ + " tệp, " + moi.length + " cơ sở dữ liệu. Đã chép kết quả, mở khung chat và dán vào là được."); }; lam(); };
  bao("Đang dò, đợi vài giây..."); const chay = () => { const t0 = Date.now(); while (viec.length && Date.now() - t0 < 60) { const v = viec.shift(); thu("dò", v); } if (viec.length) after(0.03, chay); else xong(); }; chay();
}
function xemDb(M, duong, ghiRa) {                             // chép ra chỗ tạm rồi mới mở, không đụng tới tệp gốc
  const t = String(M.temporaryDirectory().path()).replace(/\/$/, "") + "/0xinfo-do.db"; for (const d of ["", "-wal", "-shm"]) M.removeItemAtPath_error_(t + d, null); if (Number((M.attributesOfItemAtPath_error_(duong, null) || {}).NSFileSize) > 80e6) throw new Error("tệp quá lớn"); if (!M.copyItemAtPath_toPath_error_(duong, t, null)) throw new Error("không chép được"); if (M.fileExistsAtPath_(duong + "-wal")) M.copyItemAtPath_toPath_error_(duong + "-wal", t + "-wal", null);
  const o = cls("NSMutableData").dataWithLength_(16), ok = T.keep(T.unwrap(o)), cho = T.m(ok.p, "mutableBytes"), tro = () => { const b = atobNho(String(o.base64EncodedStringWithOptions_(0))); let v = 0n; for (let i = 7; i >= 0; i--) v = v << 8n | BigInt(b[i]); return v; }, ma = x => Number(x & 0xffffffffn), cp = C("CFAllocatorGetDefault");
  const kq = ma(C("sqlite3_open_v2", T.mem(t), cho, 2n, 0n)), h = tro(); if (kq || !h) throw new Error("sqlite " + kq); const chu = p => p ? nha(C("CFStringCreateWithCString", cp, p, 0x08000100n), x => String(T.nativeAt(x))) : "";
  const hoi = (sql, toiDa, moi) => { const r = ma(C("sqlite3_prepare_v2", h, T.mem(sql), 0xffffffffffffffffn, cho, 0n)), s = tro(); if (r || !s) return ghiRa("    lỗi " + r + " ở: " + sql.slice(0, 80)); try { for (let i = 0; i < toiDa && ma(C("sqlite3_step", s)) === 100; i++) moi(s); } finally { C("sqlite3_finalize", s); } };
  const cot = (s, i) => { const k = ma(C("sqlite3_column_type", s, BigInt(i))); if (k === 5) return "null"; if (k !== 4) return chu(C("sqlite3_column_text", s, BigInt(i))); const n = ma(C("sqlite3_column_bytes", s, BigInt(i))), p = C("sqlite3_column_blob", s, BigInt(i)); if (!p || !n) return "khối 0"; const b = nha(C("CFDataCreate", cp, p, BigInt(Math.min(n, 1200))), x => atobNho(String(T.wrap(T.nativeAt(x)).base64EncodedStringWithOptions_(0)))), c = b.map(v => v > 31 && v < 127 ? String.fromCharCode(v) : "\u0001").join(""); return "khối " + n + (/^[{[]/.test(c) ? " JSON " + c.replace(/\u0001/g, "").slice(0, 420) : " hex " + b.slice(0, 48).map(v => (v + 256).toString(16).slice(1)).join("") + " chữ: " + c.split(/\u0001+/).filter(x => x.length > 3).join("|").slice(0, 260)); };
  try {
    ghiRa("[CSDL] " + duong.split("/").slice(-3).join("/")); const bang = []; hoi("select name, sql from sqlite_master where type='table' and name not like 'sqlite_%'", 40, s => bang.push([cot(s, 0), cot(s, 1)]));
    for (const [ten, sql] of bang) { const q = '"' + ten.replace(/"/g, '""') + '"'; let dem = "?"; hoi("select count(*) from " + q, 1, s => { dem = cot(s, 0); }); ghiRa("  bảng " + ten + " (" + dem + " dòng): " + sql.replace(/\s+/g, " ").slice(0, 420)); if (Number(dem) > 0) hoi("select * from " + q + " order by rowid desc", 1, s => { const n = ma(C("sqlite3_column_count", s)); for (let i = 0; i < Math.min(n, 24); i++) ghiRa("    " + chu(C("sqlite3_column_name", s, BigInt(i))) + " = " + cot(s, i).slice(0, 560)); }); }
  } finally { C("sqlite3_close_v2", h); for (const d of ["", "-wal", "-shm"]) M.removeItemAtPath_error_(t + d, null); }
}
function kiemTra() {
  pinLai(); if (co("dinhVi")) { thu("định vị", () => dinhVi(true)); bao("0xInfo 0.9.5\nĐang hỏi vị trí, đợi vài giây..."); } let lan = 0;
  const xem = () => { if (++lan < 60 && (phien || noiDang)) { after(0.5, xem); return; } thu("kiểm tra", () => { const ds = tinhTrang(); bao("0xInfo 0.9.5\n" + ds.join("\n")); ds.forEach(x => log("0xInfo: " + x)); }); }; after(0.5, xem);
}

// ---------------- chạy ----------------
const Dich = newClass("OxInfoTarget", "UIView", {
  "locationManager:didUpdateLocations:": ["v32@0:8@16@24", (self, orig, q, ds) => { thu("nhận vị trí", () => nhanVi(q, ds)); }],
  "locationManager:didFailWithError:": ["v32@0:8@16@24", (self, orig, q, e) => { thu("lỗi vị trí", () => viLoi(q, e)); }],
});
const dich = Dich.alloc().init();
function pinLai() { try { docPin(); } catch (e) { tinh.pin = "lỗi: " + e; ghi("pin: " + e); } ve(); }
let nhip = 0;
every(5, () => { if (!bat) return; nhip++; if (pin.sac || nhip % 3 === 0) pinLai(); if (Date.now() - baoLuc > 60000) { try { docBao(); } catch (e) { baoLuc = Date.now(); tinh.bao = "lỗi: " + e; ghi("báo thức: " + e); } } if (co("dinhVi") && manSang()) { thu("định vị", () => dinhVi(false)); thu("tên phường", hoiNoi); } if (nhip % 6 === 0) thu("thời tiết", hoiTroi); if (nhip % 12 === 0) quet(); });
for (const t of ["com.apple.system.powersources.attach", "com.apple.system.powersources.source"]) onPost(t, () => { if (bat) after(1, pinLai); });       // cắm, rút sạc: đổi ngay
onPost("com.apple.springboard.hasBlankedScreen", () => { if (bat) after(0.6, () => { if (manSang()) { if (co("dinhVi")) thu("định vị", () => dinhVi(false)); thu("thời tiết", hoiTroi); } }); });       // vừa sáng màn hình mà vị trí đã cũ thì hỏi lại ngay
hook("SpringBoard", "frontDisplayDidChange:", (self, orig, app) => { orig(); if (bat && co("dinhVi") && (viHong || Date.now() - viKhi > 300000) && thu("app đang mở", () => !!app && coHam(app, "bundleIdentifier") && String(app.bundleIdentifier()) === "com.apple.weather", false)) after(2, () => thu("định vị", () => dinhVi(true))); if (bat && Date.now() - baoLuc > 1500) after(0.5, () => { try { docBao(); } catch (e) { tinh.bao = "lỗi: " + e; } }); });       // vừa rời app Đồng hồ: báo thức có thể đã đổi
let dongCu = hoiDong(), ktCu = pref("kiemTra"), xemCu = pref("xemThu"), doCu = pref("doNguon"), noiCu = noiGhi() + co("dinhVi");
onPrefs(() => { if (hoiDong() !== dongCu) { dongCu = hoiDong(); if (dongCu && co("dinhVi")) after(0.5, () => thu("định vị", () => dinhVi(true))); } const dn = pref("doNguon"); if (dn !== doCu) { doCu = dn; after(0.3, () => thu("dò nguồn", doNguon)); } const xt = pref("xemThu"); if (xt !== xemCu) { xemCu = xt; after(0.3, () => thu("xem thử", xemThu)); } const k = pref("kiemTra"); if (k !== ktCu) { ktCu = k; after(0.3, () => thu("kiểm tra", kiemTra)); } const n = noiGhi() + co("dinhVi"); if (n !== noiCu) { noiCu = n; noi = null; troiLuc = 0; hongLuc = 0; after(1.5, () => { if (noiGhi() + co("dinhVi") === n) thu("thời tiết", hoiTroi); }); } thu("báo thức", docBao); if (co("dinhVi")) thu("định vị", () => dinhVi(false)); thu("tên phường", hoiNoi); thu("thời tiết", hoiTroi); ve(); });
onSwitch(on => { bat = !!on; if (!on) hetPhien(); if (on) { pinLai(); quet(); } else thu("tắt", () => { for (const fg of thanh.allObjects()) { const l = fg.viewWithTag_(LOP); if (l) l.removeFromSuperview(); } if (tb) tb.setHidden_(true); }); });
pinLai(); quet(); after(1, () => { try { docBao(); } catch (e) { tinh.bao = "lỗi: " + e; ghi("báo thức: " + e); } if (co("dinhVi")) thu("định vị", () => dinhVi(true)); thu("thời tiết", hoiTroi); });
after(15, () => { if (bat) thu("tình trạng", () => tinhTrang().forEach(x => log("0xInfo: " + x))); });       // ghi vào log một lần, chụp log là đủ biết mục nào thiếu
log("0xInfo 0.9.5: đã chạy");
