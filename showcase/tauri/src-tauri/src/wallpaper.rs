//! Windows Win+D-persistent Live-Wallpaper host (`Progman`/`WorkerW`) & Desktop-Icon-safe click routing.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use std::{ffi::c_void, thread};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::{left_button_down, to_sidecar};

pub const WALLPAPER_LABEL: &str = "live_wallpaper";

#[derive(Clone)]
pub struct HotBtn {
    pub id: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

static WALLPAPER_ON: AtomicBool = AtomicBool::new(false);
// Desktop HUD without the live background: the same page in a small window, so the real wallpaper stays visible.
static HUD_ONLY: AtomicBool = AtomicBool::new(false);
static HUD_COLLAPSED: AtomicBool = AtomicBool::new(false);
const HUD_W: f64 = 372.0; // logical px, like the HUD card plus its activity list
const HUD_H: f64 = 448.0;
const HUD_COLLAPSED_H: f64 = 72.0;
static WALLPAPER_ORIGIN: Mutex<(i32, i32, f64)> = Mutex::new((0, 0, 1.0));
static LAST_STATE: Mutex<Option<Value>> = Mutex::new(None);
static HOT_BTNS: Mutex<Vec<HotBtn>> = Mutex::new(Vec::new());
static HOVER_STATE: Mutex<Option<String>> = Mutex::new(None);
static CLICK_STATE: Mutex<(bool, Option<Instant>)> = Mutex::new((false, None));

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Point {
    x: i32,
    y: i32,
}

#[link(name = "user32")]
extern "system" {
    fn FindWindowW(class: *const u16, window: *const u16) -> isize;
    fn FindWindowExW(parent: isize, after: isize, class: *const u16, window: *const u16) -> isize;
    fn EnumWindows(lp_enum_func: unsafe extern "system" fn(isize, isize) -> i32, l_param: isize) -> i32;
    fn SendMessageTimeoutW(hwnd: isize, msg: u32, wp: usize, lp: isize, flags: u32, timeout: u32, res: *mut usize) -> isize;
    fn SetParent(child: isize, new_parent: isize) -> isize;
    fn GetParent(hwnd: isize) -> isize;
    fn SetWindowPos(hwnd: isize, insert_after: isize, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
    fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
    fn SetWindowLongW(hwnd: isize, index: i32, new_long: i32) -> i32;
    fn EnumChildWindows(parent: isize, lpfn: unsafe extern "system" fn(isize, isize) -> i32, lparam: isize) -> i32;
    fn GetWindowRect(hwnd: isize, rect: *mut Rect) -> i32;
    fn GetClassNameW(hwnd: isize, buf: *mut u16, max_count: i32) -> i32;
    fn WindowFromPoint(pt: Point) -> isize;
    fn IsChild(parent: isize, hwnd: isize) -> i32;
    fn GetWindow(hwnd: isize, cmd: u32) -> isize;
    fn IsWindowVisible(hwnd: isize) -> i32;
    fn ShowWindow(hwnd: isize, cmd: i32) -> i32;
}

const GW_HWNDNEXT: u32 = 2;
const SW_SHOWNOACTIVATE: i32 = 4;

const GWL_STYLE: i32 = -16;
const GWL_EXSTYLE: i32 = -20;
const WS_CHILD: u32 = 0x4000_0000;
const WS_POPUP: u32 = 0x8000_0000;
const WS_VISIBLE: u32 = 0x1000_0000;
const WS_EX_TRANSPARENT: u32 = 0x0000_0020;
const WS_EX_TOOLWINDOW: u32 = 0x0000_0080;
const WS_EX_NOACTIVATE: u32 = 0x0800_0000;
const SWP_NOSIZE: u32 = 0x0001;
const SWP_NOMOVE: u32 = 0x0002;
const SWP_NOZORDER: u32 = 0x0004;
const SWP_NOACTIVATE: u32 = 0x0010;
const SWP_FRAMECHANGED: u32 = 0x0020;
const SWP_SHOWWINDOW: u32 = 0x0040;
const SMTO_NORMAL: u32 = 0x0000;
const HWND_BOTTOM: isize = 1;

unsafe extern "system" fn set_child_click_through(hwnd: isize, _: isize) -> i32 {
    let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
    let next = ex | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE;
    if ex != next {
        SetWindowLongW(hwnd, GWL_EXSTYLE, next as i32);
        SetWindowPos(hwnd, 0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
    }
    1
}

fn ensure_click_through(w: &WebviewWindow) {
    let _ = w.set_ignore_cursor_events(true);
    let Ok(hwnd_val) = w.hwnd() else { return };
    let hwnd = hwnd_val.0 as isize;
    unsafe {
        let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
        let next = ex | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
        if ex != next {
            SetWindowLongW(hwnd, GWL_EXSTYLE, next as i32);
        }
        EnumChildWindows(hwnd, set_child_click_through, 0);
    }
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}

fn class_of(hwnd: isize) -> String {
    if hwnd == 0 {
        return String::new();
    }
    let mut buf = [0u16; 128];
    let n = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    String::from_utf16_lossy(&buf[..n.max(0) as usize])
}

struct DesktopLayer {
    parent: isize,
    insert_after: isize,
}

unsafe extern "system" fn find_defview_owner(hwnd: isize, l_param: isize) -> i32 {
    let cls_def = wide("SHELLDLL_DefView");
    if FindWindowExW(hwnd, 0, cls_def.as_ptr(), std::ptr::null()) != 0 {
        *(l_param as *mut isize) = hwnd;
        return 0;
    }
    1
}

/// Resolve the Win32 `WorkerW` / `Progman` wallpaper host sitting strictly behind Desktop icons on Win10 & Win11.
fn find_desktop_layer(spawn_worker: bool) -> Option<DesktopLayer> {
    unsafe {
        let progman = FindWindowW(wide("Progman").as_ptr(), std::ptr::null());
        if progman == 0 {
            return None;
        }
        let cls_def = wide("SHELLDLL_DefView");
        let cls_ww = wide("WorkerW");
        if spawn_worker {
            let mut res = 0usize;
            SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, SMTO_NORMAL, 800, &mut res);
        }
        let prog_def = FindWindowExW(progman, 0, cls_def.as_ptr(), std::ptr::null());
        if prog_def != 0 {
            // Win11 24H2/25H2: SHELLDLL_DefView lives directly under Progman; placing right after it keeps icons above.
            return Some(DesktopLayer { parent: progman, insert_after: prog_def });
        }

        if !spawn_worker {
            let mut res = 0usize;
            SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, SMTO_NORMAL, 800, &mut res);
        }
        // Classic Win10 / Win11 pre-24H2: a top-level WorkerW holds SHELLDLL_DefView, sibling WorkerW is wallpaper layer.
        let mut owner: isize = 0;
        EnumWindows(find_defview_owner, &mut owner as *mut isize as isize);
        if owner != 0 {
            let worker_w = FindWindowExW(0, owner, cls_ww.as_ptr(), std::ptr::null());
            if worker_w != 0 {
                return Some(DesktopLayer { parent: worker_w, insert_after: HWND_BOTTOM });
            }
        }
        Some(DesktopLayer { parent: progman, insert_after: HWND_BOTTOM })
    }
}

/// Pin `live_wallpaper` cleanly under Explorer Desktop icons so `Win+D` never minimizes or hides it.
fn attach_to_desktop(w: &WebviewWindow, mon_px: (i32, i32, i32, i32)) {
    ensure_click_through(w);
    let Ok(hwnd_val) = w.hwnd() else { return };
    let hwnd = hwnd_val.0 as isize;
    let Some(layer) = find_desktop_layer(true) else { return };
    unsafe {
        let mut parent_rect = Rect::default();
        GetWindowRect(layer.parent, &mut parent_rect);
        let style = GetWindowLongW(hwnd, GWL_STYLE) as u32;
        let next_style = (style & !WS_POPUP) | WS_CHILD | WS_VISIBLE;
        if style != next_style {
            SetWindowLongW(hwnd, GWL_STYLE, next_style as i32);
        }
        if GetParent(hwnd) != layer.parent {
            SetParent(hwnd, layer.parent);
        }
        let lx = mon_px.0 - parent_rect.left;
        let ly = mon_px.1 - parent_rect.top;
        SetWindowPos(hwnd, layer.insert_after, lx, ly, mon_px.2, mon_px.3, SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);
        ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        EnumChildWindows(hwnd, set_child_click_through, 0);
    }
}

/// Watchdog invoked by `watch_screens` so Explorer refreshes / Win+D never hide or bury `live_wallpaper`.
pub fn ensure_attached(app: &AppHandle) {
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    let mon = target_px(app);
    *WALLPAPER_ORIGIN.lock().unwrap() = (mon.0, mon.1, mon.4);
    let Some(w) = app.get_webview_window(WALLPAPER_LABEL) else {
        set_enabled(app, true, None);
        return;
    };
    let Ok(hwnd_val) = w.hwnd() else { return };
    let hwnd = hwnd_val.0 as isize;
    let Some(layer) = find_desktop_layer(false) else { return };
    let mut need_reattach = unsafe { IsWindowVisible(hwnd) == 0 || GetParent(hwnd) != layer.parent };
    if !need_reattach && layer.insert_after != HWND_BOTTOM {
        need_reattach = unsafe { GetWindow(layer.insert_after, GW_HWNDNEXT) != hwnd };
    }
    if !need_reattach {
        let mut r = Rect::default();
        if unsafe { GetWindowRect(hwnd, &mut r) } != 0 {
            need_reattach = (r.right - r.left) != mon.2 || (r.bottom - r.top) != mon.3 || r.left != mon.0 || r.top != mon.1;
        }
    }
    if need_reattach {
        attach_to_desktop(&w, (mon.0, mon.1, mon.2, mon.3));
    }
}

/// Where the wallpaper window goes, in physical px: the whole primary monitor, or (HUD only) its bottom-right corner above the taskbar.
fn target_px(app: &AppHandle) -> (i32, i32, i32, i32, f64) {
    let m = primary_monitor_px(app);
    if !HUD_ONLY.load(Ordering::Relaxed) {
        return m;
    }
    let wa = primary_work_px(app);
    let raw_h = if HUD_COLLAPSED.load(Ordering::Relaxed) { HUD_COLLAPSED_H } else { HUD_H };
    let (w, h, pad) = ((HUD_W * m.4) as i32, ((raw_h * m.4) as i32).min(wa.3), (18.0 * m.4) as i32);
    (wa.0 + wa.2 - w - pad, (wa.1 + wa.3 - h - pad).max(wa.1 + pad), w, h, m.4)
}

fn primary_monitor_px(app: &AppHandle) -> (i32, i32, i32, i32, f64) {
    if let Ok(Some(mon)) = app.primary_monitor() {
        let p = mon.position();
        let z = mon.size();
        return (p.x, p.y, z.width as i32, z.height as i32, mon.scale_factor());
    }
    (0, 0, 1920, 1080, 1.0)
}

fn primary_work_px(app: &AppHandle) -> (i32, i32, i32, i32) {
    if let Ok(Some(mon)) = app.primary_monitor() {
        let wa = mon.work_area();
        return (wa.position.x, wa.position.y, wa.size.width as i32, wa.size.height as i32);
    }
    (0, 0, 1920, 1040)
}

pub fn set_enabled(app: &AppHandle, on: bool, state: Option<&Value>) {
    WALLPAPER_ON.store(on, Ordering::Relaxed);
    if let Some(st) = state {
        *LAST_STATE.lock().unwrap() = Some(st.clone());
    }
    let prev_only = HUD_ONLY.load(Ordering::Relaxed);
    if let Some(only) = state.and_then(|s| s.get("hudOnly")).and_then(Value::as_bool) {
        HUD_ONLY.store(only, Ordering::Relaxed);
    }
    let only_changed = HUD_ONLY.load(Ordering::Relaxed) != prev_only;
    let mon = target_px(app);
    *WALLPAPER_ORIGIN.lock().unwrap() = (mon.0, mon.1, mon.4);
    if !on {
        if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
            let _ = w.destroy();
        }
        HOT_BTNS.lock().unwrap().clear();
        return;
    }
    if only_changed {
        if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
            let _ = w.destroy();
        }
        HOT_BTNS.lock().unwrap().clear();
    }
    if app.get_webview_window(WALLPAPER_LABEL).is_none() {
        let lw = mon.2 as f64 / mon.4;
        let lh = mon.3 as f64 / mon.4;
        let hud_only = HUD_ONLY.load(Ordering::Relaxed);
        let hud_col = HUD_COLLAPSED.load(Ordering::Relaxed);
        let url = if hud_only {
            if hud_col { "jarvis/live-wallpaper.html?hudOnly=1&collapsed=1" } else { "jarvis/live-wallpaper.html?hudOnly=1" }
        } else {
            "jarvis/live-wallpaper.html"
        };
        let init_js = format!("window.__JARVIS_WALLPAPER_INIT={{hudOnly:{hud_only},collapsed:{hud_col}}};");
        let b = WebviewWindowBuilder::new(app, WALLPAPER_LABEL, WebviewUrl::App(url.into()))
            .title("Jarvis Live-Wallpaper")
            .decorations(false)
            .resizable(false)
            .shadow(false)
            .skip_taskbar(true)
            .focused(false)
            .focusable(false)
            .position(mon.0 as f64 / mon.4, mon.1 as f64 / mon.4)
            .inner_size(lw, lh)
            .disable_drag_drop_handler()
            .initialization_script(init_js)
            .background_color(tauri::window::Color(15, 23, 42, 255));
        if let Ok(w0) = b.build() {
            ensure_click_through(&w0);
            let app2 = app.clone();
            let init_state = state.cloned();
            thread::spawn(move || {
                thread::sleep(Duration::from_millis(120));
                let app3 = app2.clone();
                let _ = app2.run_on_main_thread(move || {
                    if let Some(w2) = app3.get_webview_window(WALLPAPER_LABEL) {
                        attach_to_desktop(&w2, (mon.0, mon.1, mon.2, mon.3));
                        if let Some(st) = init_state {
                            let _ = w2.eval(format!("window.__wallpaperState&&__wallpaperState({st})"));
                        }
                    }
                });
                for ms in [450_u64, 1400] {
                    thread::sleep(Duration::from_millis(ms));
                    let app_recheck = app2.clone();
                    let _ = app2.run_on_main_thread(move || {
                        if let Some(w_re) = app_recheck.get_webview_window(WALLPAPER_LABEL) {
                            ensure_click_through(&w_re);
                        }
                    });
                }
            });
            return;
        }
    }
    if app.get_webview_window(WALLPAPER_LABEL).is_some() {
        let app2 = app.clone();
        let st_opt = state.cloned();
        let _ = app.run_on_main_thread(move || {
            // Sent on every HUD change: re-parent only when Explorer dropped it, else just pass the state on.
            ensure_attached(&app2);
            if let Some(w2) = app2.get_webview_window(WALLPAPER_LABEL) {
                if let Some(st) = st_opt {
                    let _ = w2.eval(format!("window.__wallpaperState&&__wallpaperState({st})"));
                }
            }
        });
    }
}

pub fn set_hud_collapsed(app: &AppHandle, collapsed: bool) {
    HUD_COLLAPSED.store(collapsed, Ordering::Relaxed);
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    let app2 = app.clone();
    let _ = app.run_on_main_thread(move || ensure_attached(&app2));
}

pub fn sync_ready(app: &AppHandle) {
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    let st = LAST_STATE.lock().unwrap().clone();
    if let (Some(st), Some(w)) = (st, app.get_webview_window(WALLPAPER_LABEL)) {
        let _ = w.eval(format!("window.__wallpaperState&&__wallpaperState({st})"));
    }
}

pub fn forward_state(app: &AppHandle, msg: &Value) {
    *LAST_STATE.lock().unwrap() = Some(msg.clone());
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
        let _ = w.eval(format!("window.__wallpaperState&&__wallpaperState({msg})"));
    }
}

pub fn forward_event(app: &AppHandle, msg: &Value) {
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    if let Some(ev) = msg.get("event").and_then(Value::as_str) {
        let payload = msg.get("payload").cloned().unwrap_or(Value::Null);
        if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
            let _ = w.eval(format!("window.__wallpaperEvent&&__wallpaperEvent({:?},{payload})", ev));
        }
    }
}

pub fn update_buttons(raw: Value) {
    let list = raw
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| {
                    Some(HotBtn {
                        id: v.get("id")?.as_str()?.to_owned(),
                        x: v.get("x")?.as_f64()?,
                        y: v.get("y")?.as_f64()?,
                        w: v.get("w")?.as_f64()?,
                        h: v.get("h")?.as_f64()?,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    *HOT_BTNS.lock().unwrap() = list;
}

fn is_desktop_surface_under(app: &AppHandle, raw_x: f64, raw_y: f64) -> bool {
    let h = unsafe { WindowFromPoint(Point { x: raw_x.round() as i32, y: raw_y.round() as i32 }) };
    if h == 0 {
        return false;
    }
    if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
        if let Ok(wh) = w.hwnd() {
            let wh_i = wh.0 as isize;
            if h == wh_i || unsafe { IsChild(wh_i, h) != 0 } {
                return true;
            }
        }
    }
    let cls = class_of(h);
    matches!(cls.as_str(), "SysListView32" | "SHELLDLL_DefView" | "WorkerW" | "Progman")
}

/// Deliver Desktop-only hover & 1-click workflow hits even when Explorer `SysListView32` sits above `WorkerW`.
pub fn on_cursor_tick(app: &AppHandle, raw_x: f64, raw_y: f64) {
    if !WALLPAPER_ON.load(Ordering::Relaxed) {
        return;
    }
    let btns = HOT_BTNS.lock().unwrap().clone();
    if btns.is_empty() {
        return;
    }
    let (mx, my, scale) = *WALLPAPER_ORIGIN.lock().unwrap();
    let lx = (raw_x - mx as f64) / scale.max(0.5);
    let ly = (raw_y - my as f64) / scale.max(0.5);
    let hit = btns.into_iter().find(|b| lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h);
    let on_desktop = hit.is_some() && is_desktop_surface_under(app, raw_x, raw_y);
    let active_id = if on_desktop { hit.as_ref().map(|b| b.id.clone()) } else { None };

    let mut prev_hover = HOVER_STATE.lock().unwrap();
    if *prev_hover != active_id {
        *prev_hover = active_id.clone();
        if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
            let (hx, hy) = if active_id.is_some() { (lx, ly) } else { (-1000.0, -1000.0) };
            let _ = w.eval(format!("window.__wallpaperHover&&__wallpaperHover({hx:.1},{hy:.1})"));
        }
    }
    drop(prev_hover);

    let down = left_button_down();
    let mut clk = CLICK_STATE.lock().unwrap();
    let fresh = down && !clk.0 && clk.1.is_none_or(|t| t.elapsed() > Duration::from_millis(280));
    clk.0 = down;
    if fresh {
        if let Some(id) = active_id {
            clk.1 = Some(Instant::now());
            if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
                if id == "__wf_toggle__" {
                    let _ = w.eval("window.__wallpaperToggleMenu&&__wallpaperToggleMenu()");
                } else if id == "__sc_toggle__" {
                    let _ = w.eval("window.__wallpaperToggleShortcuts&&__wallpaperToggleShortcuts()");
                } else if id == "__md_toggle__" {
                    let _ = w.eval("window.__wallpaperToggleModels&&__wallpaperToggleModels()");
                } else if id == "__act_toggle__" {
                    let _ = w.eval("window.__wallpaperToggleActivity&&__wallpaperToggleActivity()");
                } else if id == "__hud_toggle__" {
                    let _ = w.eval("window.__wallpaperToggleHud&&__wallpaperToggleHud()");
                } else {
                    let _ = w.eval("window.__wallpaperCloseMenu&&__wallpaperCloseMenu()");
                    to_sidecar(app, &json!({ "type": "workflow_run", "id": id, "via": "wallpaper" }));
                }
            }
        } else if is_desktop_surface_under(app, raw_x, raw_y) {
            if let Some(w) = app.get_webview_window(WALLPAPER_LABEL) {
                let _ = w.eval("window.__wallpaperCloseMenu&&__wallpaperCloseMenu()");
            }
        }
    }
    let _ = std::ptr::null::<c_void>();
}
