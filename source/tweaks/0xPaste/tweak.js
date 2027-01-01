// 0xPaste 1.0 - tự trả lời hộp "Cho phép dán" của iOS khi ClipLog đọc hoặc đưa ra nội dung copy. GPLv3.
// Hộp hỏi là một UIAlertController do SpringBoard hiện: “Màn hình chính” muốn dán từ “Safari” (ClipLog đang lưu),
// hoặc “Zalo” muốn dán từ “Màn hình chính” (đang dán một mục của ClipLog).
const NUT = ["cho phép dán", "allow paste"];                 // phải đúng nguyên chữ: "Không cho phép dán" không bao giờ khớp
const NHA = ["màn hình chính", "home screen", "springboard", "jinsb"];
let bat = true;
const chu = s => s === null || s === undefined ? "" : String(s).normalize("NFC").replace(/\s+/g, " ").trim();
const thuong = s => chu(s).toLowerCase();
const ten = hop => [...chu(hop.title()).matchAll(/[“"«„]([^“”"«»„]+)[”"»“]/g)].map(m => thuong(m[1]));

// Nút cần bấm, hoặc null nếu hộp này để người dùng tự trả lời
function nutCua(hop) {
  if (!bat) return null;
  const nut = (hop.actions() || []).find(a => NUT.includes(thuong(a.title())));
  if (!nut) return null;
  const [ai, tu] = ten(hop);
  if (!ai || !tu) { log("0xPaste: không đọc được tên app:", chu(hop.title())); return null; }
  const duoc = NHA.includes(ai) ? pref("copy") : NHA.includes(tu) ? pref("dan") : pref("moiApp");
  return duoc ? nut : null;
}
function man(hop) {                                           // cả hộp lẫn nền tối phía sau
  const p = hop.presentationController(), v = p ? p.containerView() : null;
  return v || hop.view();
}
function bam(hop, nut) {                                      // như khi ngón tay chạm vào nút: đóng hộp rồi chạy việc của nút
  for (const [s, ...a] of [["_dismissWithAction:", nut], ["_dismissAnimated:triggeringAction:triggeredByPopoverDimmingView:dismissCompletion:", false, nut, false, null]])
    if (hop.call("respondsToSelector:", s)) { hop.call(s, ...a); return true; }
  return false;
}

const m1 = hook("UIAlertController", "viewWillAppear:", (hop, orig) => {
  orig();
  try { if (pref("giau") && nutCua(hop)) man(hop).setAlpha_(0); } catch (e) { log("0xPaste:", String(e)); }
});
const m2 = hook("UIAlertController", "viewDidAppear:", (hop, orig) => {
  orig();
  let nut = null;
  try { nut = nutCua(hop); } catch (e) { log("0xPaste:", String(e)); }
  if (!nut) return;
  const v = man(hop), ve = chu(hop.title());
  if (pref("giau")) v.setAlpha_(0);
  const hien = () => { try { v.setAlpha_(1); } catch (e) { log("0xPaste:", String(e)); } };
  after(0.02, () => {
    let xong = false;
    try { xong = bam(hop, nut); } catch (e) { log("0xPaste: bấm:", String(e)); }
    log("0xPaste:", xong ? "đã cho phép:" : "không bấm được, hiện lại hộp:", ve);
    if (!xong) hien();
  });
  after(2, () => { try { if (hop.viewIfLoaded() && hop.view().window() && !hop.isBeingDismissed()) { log("0xPaste: hộp chưa đóng, hiện lại:", ve); hien(); } } catch (e) { hien(); } });       // không bao giờ để một hộp vô hình nằm lại
});
onSwitch(on => { bat = !!on; });
log("0xPaste 1.0: hook", m1 + "/" + m2);
