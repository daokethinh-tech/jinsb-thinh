// 0xRing 0.4 - vòng pin, Wi-Fi và sóng của cả hai SIM gộp một chỗ trên thanh trạng thái. GPLv3. Mã viết mới hoàn toàn.
// Kiểu gộp ba thứ vào một vòng là ý của DuoBar (34306, Lober26), vốn theo iPhone Duo. Cách lấy màu theo nền: như NetHUD của 34306 và 0xLunar.
// Biểu tượng gốc của iOS không bị xóa hay ẩn: chỉ che bằng một mặt nạ rỗng, tắt tweak là hiện lại nguyên vẹn. Không gửi gì đi đâu.
if (typeof newClass !== "function" || typeof onPost !== "function" || typeof __jinsb === "undefined") throw new Error("0xRing cần jinsb 2.4.0 trở lên, và “Stay without jinsb” phải bật");
const daGhi = {}; const ghi = chu => { if (daGhi[chu]) return; daGhi[chu] = true; log("0xRing: " + chu); }, thu = (viec, fn, hong = null) => { try { return fn(); } catch (e) { ghi(viec + ": " + e); return hong; } };
const may = () => cls("UIApplication").sharedApplication(), coHam = (o, s) => !!o && !!o.call("respondsToSelector:", s), lay = (o, s) => { try { return coHam(o, s) ? o.call(s) : null; } catch (e) { return null; } };
const so = (k, md) => { const n = Number(pref(k)); return pref(k) === null || !Number.isFinite(n) ? md : n; }, co = k => pref(k) !== false, bo = k => pref(k) === true;
const NHAN = "STUIStatusBarStringView", LOP = 730700; let bat = true;
const mau = hex => cls("UIColor").colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, 1), LUC = mau("30D158"), DO = mau("FF453A"), VANG = mau("FFD60A"), XANH = mau("40A9FF");
const huong = () => { try { const o = Number(may().activeInterfaceOrientation()); return o >= 1 && o <= 4 ? o : 1; } catch (e) { return 1; } };
const phong = (to, dam) => cls("UIFont").systemFontOfSize_weight_(to, dam);
const thanh = cls("NSHashTable").weakObjectsHashTable();      // các thanh trạng thái đã gắn, không giữ chúng sống

// ---------------- dữ liệu ----------------
// Thanh trạng thái của iOS 27 giữ sẵn mọi thứ: cellularEntry là SIM chính, secondaryCellularEntry là SIM thứ hai.
let tt = { pin: null, sac: false, tk: false, wifi: null, bay: false, sim: [null, null], mang: "" }, tinh = "chưa có dữ liệu", ttCu = "";
function duLieu(fg) { for (let v = fg, i = 0; v && i < 5; v = v.superview(), i++) for (const h of ["currentAggregatedData", "currentData"]) { const d = lay(v, h); if (d && coHam(d, "cellularEntry")) return d; } return null; }
function docSim(e) { if (!e || !coHam(e, "displayValue")) return null; const on = !coHam(e, "isEnabled") || !!e.isEnabled(), n = Number(e.displayValue()), ten = String(lay(e, "string") || "").trim(), loai = Number(lay(e, "type")) || 0; return { vach: on && n >= 0 ? Math.min(4, Math.round(n)) : 0, on, ten, loai }; }
function doc() {
  const ds = thanh.allObjects(), fg = ds.find(f => f.window()) || ds[0], d = fg ? duLieu(fg) : null; if (!d) { tinh = ds.length ? "thanh trạng thái không có dữ liệu" : "chưa thấy thanh trạng thái"; return false; }
  const p = lay(d, "mainBatteryEntry") || lay(d, "batteryEntry"), w = lay(d, "wifiEntry"), b = lay(d, "airplaneModeEntry"), moi = { pin: null, sac: false, tk: false, wifi: null, bay: !!(b && lay(b, "isEnabled")), sim: [docSim(lay(d, "cellularEntry")), docSim(lay(d, "secondaryCellularEntry"))], mang: tt.mang };
  if (p) { const c = Number(lay(p, "capacity")), s = Number(lay(p, "state")) || 0; if (Number.isFinite(c) && lay(p, "capacity") !== null) moi.pin = c > 0 && c < 1 ? c * 100 : c; moi.sac = s === 1 || s === 2; moi.tk = !!lay(p, "saverModeActive"); }
  if (moi.pin === null) { const v = bieuTuong(fg).find(x => x.loai === "pin"), c = v ? Number(lay(v.v, "chargePercent")) : NaN; if (c >= 0 && c <= 1) moi.pin = c * 100; } if (moi.pin !== null) moi.pin = Math.max(0, Math.min(100, Math.round(moi.pin)));
  if (w && (!coHam(w, "isEnabled") || w.isEnabled())) moi.wifi = Math.max(0, Math.min(3, Number(lay(w, "displayValue")) || 0)); if (moi.sim[1] && !moi.sim[1].on) moi.sim[1] = null; tt = moi;
  const noi = (s, t) => t + ": " + (s ? (s.ten || "không tên") + ", " + s.vach + " vạch" + (s.on ? "" : ", chưa có sóng") + (s.loai ? ", mạng loại " + s.loai : "") : "không có"); tinh = noi(tt.sim[0], "SIM chính") + "\n" + noi(tt.sim[1], "SIM thứ hai") + "\nPin " + tt.pin + "%" + (tt.sac ? ", đang sạc" : "") + (tt.tk ? ", tiết kiệm pin" : "") + "; Wi-Fi " + (tt.wifi === null ? "tắt" : tt.wifi + "/3") + "; chữ mạng: " + (tt.mang || "không");
  const k = JSON.stringify(tt); if (k === ttCu) return false; ttCu = k; return true;
}

// ---------------- biểu tượng gốc của iOS ----------------
const tenLop = new WeakMap(), daChe = cls("NSHashTable").weakObjectsHashTable(); let matNa = null;
const lopTen = v => { let t = tenLop.get(v); if (t === undefined) { t = (/^<([\w.]+)/.exec(String(v)) || ["", ""])[1]; tenLop.set(v, t); } return t; };
const laMang = t => /^(5G\S{0,3}( UW| UC)?|4G\+?|LTE\+?|3G|2G|H\+?|E|EDGE|GPRS|1x|SOS)$/i.test(t);
function bieuTuong(fg) {
  const ra = [], W = fg.bounds()[2]; for (const v of fg.subviews() || []) {
    const t = lopTen(v); if (/Battery/i.test(t)) ra.push({ v, loai: "pin" }); else if (/Wi-?Fi/i.test(t)) ra.push({ v, loai: "wifi" }); else if (/Cellular|SignalView$/i.test(t)) ra.push({ v, loai: "song" });
    else if (/StringView$/.test(t)) { const c = String(v.text() || "").trim(); if (laMang(c) && v.frame()[0] > W * 0.55) ra.push({ v, loai: "mang", chu: c.toUpperCase() }); } else if (tt.bay && /ImageView$/.test(t) && v.frame()[0] > W * 0.7) ra.push({ v, loai: "bay" });
  } return ra;
}
function che(ds) { if (!matNa) matNa = cls("CALayer"); for (const { v } of ds) { const l = v.layer(); if (!l.mask()) { l.setMask_(matNa.layer()); daChe.addObject_(v); } } }
function boChe(giuLai = []) { for (const v of daChe.allObjects()) { if (giuLai.some(x => x.v.isEqual_(v))) continue; v.layer().setMask_(null); daChe.removeObject_(v); } }

// ---------------- vẽ ----------------
// Kích thước tính theo điểm, đo từ ảnh chụp máy 440 điểm; gốc tọa độ là tâm vòng.
const R = 17.3, NET = 3, D2R = Math.PI / 180, CUNG = [[147.2, 231], [309, 392.8]], HANG = [{ cho: [[-9.6, 15.2], [-3.2, 17.4], [3.2, 17.4], [9.6, 15.2]], to: 3.7 }, { cho: [[-7.67, 10.6], [-2.57, 12.7], [2.57, 12.7], [7.67, 10.6]], to: 2.5 }], SONG = { y: 5.2, r: [2, 5.45, 10.9], goc: 48, net: 2.45 }, C = 24;       // SONG: hình Wi-Fi, y là tâm của chấm; HANG: hàng dưới, hàng trên; C: nửa cạnh của khung vẽ
function dung(fg, k) {
  const V = () => cls("UIView").alloc(), lop = V().initWithFrame_([0, 0, 2 * C * k, 2 * C * k]); lop.setTag_(LOP); lop.setUserInteractionEnabled_(false); lop.setAccessibilityIdentifier_("0xring2-" + k);
  const v = V().initWithFrame_([0, 0, 2 * C * k, 2 * C * k]); v.setTag_(LOP + 1); lop.addSubview_(v); const B = cls("UIBezierPath"), S = cls("CAShapeLayer");
  for (let n = 0; n < 2; n++) for (const [a, b] of CUNG) { const p = B.bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_([C * k, C * k], R * k, a * D2R, b * D2R, true), s = S.layer(); s.setPath_(p.CGPath()); s.setLineWidth_(NET * k); s.setLineCap_("round"); s.setFillColor_(cls("UIColor").clearColor().CGColor()); v.layer().addSublayer_(s); }       // hai nét nền, rồi hai nét mức pin
  const w = V().initWithFrame_([0, 0, 2 * C * k, 2 * C * k]); w.setTag_(LOP + 4); w.setHidden_(true); lop.addSubview_(w); const [xw, yw] = [C * k, (C + SONG.y) * k];       // Wi-Fi: một chấm, hai nét cong, cỡ bằng của DuoBar
  for (let n = 0; n < 3; n++) { const s = S.layer(), p = n ? B.bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_([xw, yw], SONG.r[n] * k, (270 - SONG.goc) * D2R, (270 + SONG.goc) * D2R, true) : B.bezierPathWithOvalInRect_([xw - SONG.r[0] * k, yw - SONG.r[0] * k, 2 * SONG.r[0] * k, 2 * SONG.r[0] * k]); s.setPath_(p.CGPath()); s.setLineWidth_(n ? SONG.net * k : 0); s.setLineCap_("round"); s.setFillColor_(cls("UIColor").clearColor().CGColor()); w.layer().addSublayer_(s); }
  const so_ = cls("UILabel").alloc().init(); so_.setTag_(LOP + 2); so_.setTextAlignment_(1); lop.addSubview_(so_); for (const t of [3, 6]) { const h = cls("UIImageView").alloc().init(); h.setTag_(LOP + t); h.setContentMode_(1); h.setHidden_(true); lop.addSubview_(h); }       // 3: tia sét, 6: máy bay
  const mg = cls("UILabel").alloc().init(); mg.setTag_(LOP + 5); mg.setTextAlignment_(1); mg.setHidden_(true); lop.addSubview_(mg);
  for (let i = 0; i < 8; i++) { const c = V().init(); c.setTag_(LOP + 10 + i); c.setHidden_(true); lop.addSubview_(c); } fg.addSubview_(lop); return lop;
}
const khoHinh = new Map(); function hinh(ten, to) {
  const k = ten + to; if (!khoHinh.has(k)) { if (khoHinh.size > 40) khoHinh.clear(); khoHinh.set(k, cls("UIImage").systemImageNamed_withConfiguration_(ten, cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(to, 8))); } return khoHinh.get(k);
}
function datHinh(h, a, x, y, m) { h.setHidden_(!a); if (!a) return; h.setImage_(a); const s = a.size(); h.setFrame_([x - s[0] / 2, y - s[1] / 2, s[0], s[1]]); if (m) h.setTintColor_(m); }
function veVao(fg, m) {
  const b = fg.bounds(), W = b[2], k = Math.max(0.5, so("co", 100) / 100), sua = huong() === 1 && W >= 300; let lop = fg.viewWithTag_(LOP); const bt = bieuTuong(fg), goc = bt.find(x => x.loai === "pin");
  if (!bat || !sua || tt.pin === null || !goc) { if (lop) lop.setHidden_(true); if (!goc) return; for (const x of bt) { const l = x.v.layer(); if (l.mask()) { l.setMask_(null); daChe.removeObject_(x.v); } } return; }       // không vẽ được thì trả biểu tượng gốc lại
  const cu = lop && lop.viewWithTag_(LOP + 2).textColor(); if (lop && String(lop.accessibilityIdentifier()) !== "0xring2-" + k) { lop.removeFromSuperview(); lop = null; } if (!lop) { lop = dung(fg, k); ghi("đã gắn vào thanh trạng thái rộng " + W); } const chu = m || cu || cls("UIColor").whiteColor();
  lop.setFrame_([W - 74.2 + so("ngang", 0) - C * k, 32.3 + so("doc", 0) - C * k, 2 * C * k, 2 * C * k]); const an = goc.v.isHidden(); lop.setHidden_(an); lop.viewWithTag_(LOP + 2).setTextColor_(chu); if (an) return; che(bt);       // iOS ẩn pin thì vòng cũng ẩn theo
  const P = tt.pin, mp = tt.tk ? VANG : P <= 20 && !tt.sac ? DO : bo("vongTrang") && !tt.sac ? chu : LUC, net = lop.viewWithTag_(LOP + 1).layer().sublayers(), mo = chu.colorWithAlphaComponent_(0.3); [mo, mo, mp, mp].forEach((c, i) => net[i].setStrokeColor_(c.CGColor()));
  [Math.min(1, P / 50), Math.max(0, (P - 50) / 50)].forEach((x, i) => { net[2 + i].setHidden_(x <= 0); net[2 + i].setStrokeEnd_(x); });
  const nh = lop.viewWithTag_(LOP + 2), set = tt.sac ? hinh("bolt.fill", 7 * k) : null, hienSo = co("hienSo"); nh.setHidden_(!hienSo); nh.setTextColor_(chu); let xs = 0; if (hienSo) { nh.setFont_(phong((P > 99 ? tt.sac ? 8.5 : 9.5 : 10.2) * k, 0.4)); nh.setText_(String(P)); const s = nh.sizeThatFits_([60, 30]), w = Math.ceil(s[0]), h = Math.ceil(s[1]), ws = set ? set.size()[0] : 0; nh.setFrame_([C * k - (w + ws) / 2, (C - 14.5) * k - h / 2, w, h]); xs = C * k + w / 2; } datHinh(lop.viewWithTag_(LOP + 3), set, hienSo ? xs : C * k, (C - 14.5) * k, chu);
  const coW = tt.wifi !== null, mg = lop.viewWithTag_(LOP + 5), tm = coW || tt.bay ? "" : tt.mang; const wf = lop.viewWithTag_(LOP + 4); wf.setHidden_(!coW); if (coW) wf.layer().sublayers().forEach((l, i) => { const c = (tt.wifi > i ? chu : mo).CGColor(); if (i) l.setStrokeColor_(c); else l.setFillColor_(c); });
  mg.setHidden_(!tm); mg.setTextColor_(chu); if (tm) { mg.setFont_(phong((tm.length > 2 ? 8.5 : 11) * k, 0.4)); mg.setText_(tm); const s = mg.sizeThatFits_([60, 30]), w = Math.ceil(s[0]), h = Math.ceil(s[1]); mg.setFrame_([C * k - w / 2, (C + 0.5) * k - h / 2, w, h]); }
  datHinh(lop.viewWithTag_(LOP + 6), tt.bay ? hinh("airplane", 9 * k) : null, C * k, (C + (coW ? 15 : 2)) * k, chu);
  const doi = bo("doiHang") && tt.sim[1], sim = doi ? [tt.sim[1], tt.sim[0]] : tt.sim, mot = tt.sim[0] && tt.sim[1] && (tt.sim[0].loai > 0) !== (tt.sim[1].loai > 0);
  HANG.forEach((h, n) => h.cho.forEach(([x, y], i) => { const c = lop.viewWithTag_(LOP + 10 + n * 4 + i), s = sim[n], to = (n ? so("coTren", h.to) : h.to) * k; c.setHidden_(!s || tt.bay); if (!s || tt.bay) return; c.setFrame_([(C + x) * k - to / 2, (C + y) * k - to / 2, to, to]); c.layer().setCornerRadius_(to / 2); c.setBackgroundColor_(bo("toMang") && mot && s.loai > 0 ? XANH : chu); c.setAlpha_(i < s.vach ? 1 : 0.3); }));
}
let veHen = false; function ve() { if (veHen) return; veHen = true; after(0.03, () => { veHen = false; thu("vẽ", () => { for (const fg of thanh.allObjects()) veVao(fg, null); }); }); }

// ---------------- gắn vào thanh trạng thái, lấy màu iOS tính theo nền ----------------
let gom = [], gomHen = false;
function chaCua(nhan) { const c = nhan.superview(), F = cls("STUIStatusBarForegroundView"); if (!c) return null; if (F) { for (let v = c, i = 0; v && i < 4; v = v.superview(), i++) if (v.isKindOfClass_(F)) return v; } return c; }
function ganVao(nhan, m) {
  const fg = chaCua(nhan), w = nhan.window(); if (!fg || !w) return; const CC = cls("SBControlCenterWindow"); if (CC && w.isKindOfClass_(CC)) return; if (fg.bounds()[2] < 300) return; const moi = !thanh.containsObject_(fg); thanh.addObject_(fg); if (moi) lam(); veVao(fg, m || nhan.textColor());       // trung tâm điều khiển giữ nguyên của iOS: ở đó có sẵn tên hai nhà mạng
}
const laMau = a => { const c = a && coHam(a, "textColor") ? a.valueForKey_("textColor") : null; return c && c.isKindOfClass_(cls("UIColor")) ? c : null; };
const gopThanh = (ds, fn) => { const xong = []; for (const x of ds) { const c = chaCua(x[0]); if (!c || xong.some(y => y.isEqual_(c))) continue; xong.push(c); fn(x); } };
if (hook(NHAN, "applyStyleAttributes:", (nhan, orig, a) => { orig(); if (!bat) return; gom.push([nhan, a]); if (gom.length > 24) gom.shift(); if (gomHen) return; gomHen = true; after(0.06, () => { gomHen = false; const ds = gom; gom = []; thu("đổi màu", () => gopThanh(ds.reverse(), x => ganVao(x[0], laMau(x[1])))); }); }) === false) throw new Error("iOS này không có " + NHAN);
hook("_UIBatteryView", "didMoveToWindow", (v, orig) => { orig(); if (bat && v.window()) after(0.02, () => thu("pin mới", () => { for (const fg of thanh.allObjects()) if (v.isDescendantOfView_(fg)) veVao(fg, null); })); });       // iOS dựng lại biểu tượng pin: che ngay
const quet = () => thu("tìm thanh trạng thái", () => gopThanh(views(NHAN).map(n => [n]), x => ganVao(x[0], null)));
function lam() {                                              // đọc lại; có gì đổi, hoặc iOS vừa thêm biểu tượng, thì vẽ lại
  let doi = thu("đọc", doc, false); for (const fg of thanh.allObjects()) { if (!fg.window()) continue; const bt = thu("biểu tượng", () => bieuTuong(fg), []); const m = bt.find(x => x.loai === "mang"), chu = m ? m.chu : ""; if (chu !== tt.mang) { tt.mang = chu; ttCu = ""; doi = true; } const lop = fg.viewWithTag_(LOP), g = bt.find(x => x.loai === "pin"); if (lop && g && (lop.isHidden() !== g.v.isHidden() || bt.some(x => !x.v.layer().mask()))) doi = true; }
  if (doi) ve(); return doi;
}

// ---------------- thanh ngang của trung tâm điều khiển ở màn hình khóa ----------------
// Vạch mờ nằm ngay dưới cụm pin, đè lên các chấm sóng. Che bằng mặt nạ rỗng như biểu tượng gốc; vuốt mở trung tâm điều khiển không dùng tới nó nên vẫn chạy.
const DAY = "CSTeachableMomentsContainerView", daCheThanh = cls("NSHashTable").weakObjectsHashTable(), anThanh = () => bat && co("anThanh"); let thanhTin = "chưa thấy";
function cheThanh(v) { for (const h of ["controlCenterGrabberContainerView", "controlCenterGrabberView"]) { const x = lay(v, h); if (!x) continue; const l = x.layer(); if (!l.mask()) { l.setMask_(cls("CALayer").layer()); daCheThanh.addObject_(x); } thanhTin = "đã ẩn"; } }
function xepThanh() { if (anThanh()) { for (const v of views(DAY)) cheThanh(v); return; } for (const x of daCheThanh.allObjects()) x.layer().setMask_(null); daCheThanh.removeAllObjects(); thanhTin = "để nguyên"; }
if (cls(DAY)) hook(DAY, "layoutSubviews", (v, orig) => { orig(); if (anThanh()) thu("ẩn thanh ngang", () => cheThanh(v)); }); else thanhTin = "iOS này không có";

// ---------------- dòng kiểm tra ----------------
let tb = null, tbChu = null, lanBao = 0;
// Chữ viết bằng tiếng Việt; khi chọn English, hoặc chọn Theo máy mà máy không dùng tiếng Việt, thì thay từng cụm trước khi hiện. Mỗi lúc chỉ hiện một thứ tiếng.
const TA = [["; thanh ngang ở màn hình khóa: ", "; Lock Screen bar: "], ["iOS này không có", "not on this iOS"], ["chưa thấy thanh trạng thái", "no status bar found"], ["chưa thấy", "not found"], ["để nguyên", "shown"], ["đã ẩn", "hidden"], ["Biểu tượng pin đang bị ẩn: tắt DuoBar rồi thử lại", "The battery icon is hidden: turn DuoBar off and try again"], ["Không thấy biểu tượng pin của iOS. Có: ", "The battery icon of iOS was not found. Found: "], ["thanh trạng thái không có dữ liệu", "the status bar has no data"], ["chưa thấy thanh trạng thái", "no status bar found"], ["Biểu tượng pin: ", "Battery icon: "], ["chưa có dữ liệu", "no data yet"], [", tiết kiệm pin", ", Low Power Mode"], [", chưa có sóng", ", no signal"], [", mạng loại ", ", network type "], ["; chữ mạng: ", "; network label: "], ["SIM thứ hai", "Second SIM"], [", đang sạc", ", charging"], ["không tên", "no name"], ["SIM chính", "Primary SIM"], [", thanh: ", ", bars: "], ["không có", "none"], [" vạch", " bars"], ["\nPin ", "\nBattery "], ["không", "none"], ["tắt", "off"]];
function motTieng(chu) {
  const k = String(pref("tieng") || ""), anh = /^English/.test(k) || !/^Tiếng Việt/.test(k) && !thu("ngôn ngữ", () => /^vi\b/i.test(String(cls("NSLocale").preferredLanguages()[0])), true); return anh ? TA.reduce((a, [v, e]) => a.split(v).join(e), chu) : chu;
}
function bao(chu) {
  const c = may().windowSceneManager().activeDisplayWindowScene(); if (!c) return; if (!tb) { tb = cls("UIWindow").alloc().initWithWindowScene_(c); tb.setWindowLevel_(1103); tb.setUserInteractionEnabled_(false); tb.setBackgroundColor_(mau("23252C")); tb.layer().setCornerRadius_(18); tb.setClipsToBounds_(true); tbChu = cls("UILabel").alloc().init(); tbChu.setNumberOfLines_(0); tbChu.setFont_(phong(14, 0)); tbChu.setTextColor_(mau("FFFFFF")); tb.addSubview_(tbChu); } else if (!c.isEqual_(tb.windowScene())) tb.setWindowScene_(c);
  const W = c.screen().bounds()[2], w = Math.min(W - 40, 380), lan = ++lanBao; tbChu.setText_(motTieng(chu)); const s = tbChu.sizeThatFits_([w - 32, 500]), h = Math.ceil(s[1]); tb.setFrame_([(W - w) / 2, 72, w, h + 26]); tbChu.setFrame_([16, 13, w - 32, h]); tb.setHidden_(false); after(12, () => { if (lan === lanBao) tb.setHidden_(true); });
}
function kiemTra() {
  quet(); lam(); thu("ẩn thanh ngang", xepThanh); const ds = thanh.allObjects(), fg = ds.find(f => f.window()) || ds[0], bt = fg ? bieuTuong(fg) : [], g = bt.find(x => x.loai === "pin"); const khac = fg ? (fg.subviews() || []).map(lopTen).filter(t => t && !/StringView$/.test(t)) : [];
  bao("0xRing 0.4\n" + tinh + "; thanh ngang ở màn hình khóa: " + thanhTin + "\n" + (!g ? "Không thấy biểu tượng pin của iOS. Có: " + [...new Set(khac)].join(", ") : g.v.isHidden() ? "Biểu tượng pin đang bị ẩn: tắt DuoBar rồi thử lại" : "Biểu tượng pin: " + g.v.frame().map(Math.round).join(" ") + ", thanh: " + ds.length));
}

// ---------------- chạy ----------------
let nhip = 0; every(2, () => { if (!bat) return; nhip++; if (nhip % 30 === 0) quet(); else lam(); });
every(1, () => { if (!bat) return; const h = huong(); if (h !== huongCu) { huongCu = h; ve(); } }); let huongCu = huong();
for (const t of ["com.apple.system.powersources.attach", "com.apple.system.powersources.source"]) onPost(t, () => { if (bat) after(0.5, lam); });
let ktCu = pref("kiemTra"); onPrefs(() => { const k = pref("kiemTra"); if (k !== ktCu) { ktCu = k; after(0.3, () => thu("kiểm tra", kiemTra)); } ve(); thu("ẩn thanh ngang", xepThanh); });
onSwitch(on => { bat = !!on; thu("ẩn thanh ngang", xepThanh); if (on) { quet(); ttCu = ""; lam(); } else thu("tắt", () => { for (const fg of thanh.allObjects()) { const l = fg.viewWithTag_(LOP); if (l) l.removeFromSuperview(); } boChe(); if (tb) tb.setHidden_(true); }); });
quet(); thu("ẩn thanh ngang", xepThanh); log("0xRing 0.4: đã chạy, thanh ngang: " + thanhTin);
