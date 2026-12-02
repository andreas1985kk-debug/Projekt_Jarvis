// `select`: drag to choose an area of the screen, like macOS's own selection. The screen freezes under a dimmed
// copy of itself, the dragged area shows bright, Esc (or a right click) cancels. The area is saved as a PNG.
use crate::capture::{grab_screen, save, Shot};
use crate::logic::freehand_bounds;
use crate::win::force_front;
use std::cell::RefCell;
use std::ffi::c_void;
use windows::core::w;
use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, ReleaseCapture, SetCapture, SetFocus, VK_BACK, VK_CONTROL, VK_ESCAPE, VK_RETURN, VK_SPACE, VK_TAB};
use windows::Win32::UI::WindowsAndMessaging::*;

struct Snap {
    full: Vec<u8>,
    bits: *mut u8,
    mem: HDC,
    w: i32,
    h: i32,
    freehand: bool,
    drawing: bool,
    strokes: Vec<Vec<(i32, i32)>>,
    start: Option<(i32, i32)>,
    prev: Option<RECT>,
    done: Option<Option<(RECT, bool)>>,
}

thread_local! {
    static SNAP: RefCell<Option<Snap>> = const { RefCell::new(None) };
}

const ACCENT: [u8; 4] = [0xe2, 0xff, 0x78, 255];

fn norm(a: (i32, i32), b: (i32, i32)) -> RECT {
    RECT { left: a.0.min(b.0), top: a.1.min(b.1), right: a.0.max(b.0), bottom: a.1.max(b.1) }
}

fn bounds_to_rect(b: Option<(i32, i32, i32, i32)>) -> Option<RECT> {
    b.map(|(left, top, right, bottom)| RECT { left, top, right, bottom })
}

fn stamp_dot(buf: &mut [u8], w: i32, h: i32, cx: i32, cy: i32, radius: i32) {
    let r2 = radius * radius;
    for dy in -radius..=radius {
        for dx in -radius..=radius {
            if dx * dx + dy * dy > r2 { continue; }
            let (x, y) = (cx + dx, cy + dy);
            if x < 0 || x >= w || y < 0 || y >= h { continue; }
            let i = ((y * w + x) * 4) as usize;
            buf[i..i + 4].copy_from_slice(&ACCENT);
        }
    }
}

fn stamp_seg(buf: &mut [u8], w: i32, h: i32, a: (i32, i32), b: (i32, i32)) {
    let steps = (b.0 - a.0).abs().max((b.1 - a.1).abs()).max(1);
    for s in 0..=steps {
        let x = a.0 + (b.0 - a.0) * s / steps;
        let y = a.1 + (b.1 - a.1) * s / steps;
        stamp_dot(buf, w, h, x, y, 3);
    }
}

impl Snap {
    fn all_points(&self) -> Vec<(i32, i32)> {
        self.strokes.iter().flatten().copied().collect()
    }
    fn paint_strokes(&self, buf: &mut [u8]) {
        for st in &self.strokes {
            for win in st.windows(2) {
                stamp_seg(buf, self.w, self.h, win[0], win[1]);
            }
            if st.len() == 1 {
                stamp_dot(buf, self.w, self.h, st[0].0, st[0].1, 3);
            }
        }
    }
    /// Paints one area of the frame: dimmed outside selection, bright inside it, plus active marker strokes.
    fn paint(&mut self, area: RECT, sel: Option<RECT>, border: bool) {
        let (l, t) = (area.left.max(0), area.top.max(0));
        let (r, b) = (area.right.min(self.w), area.bottom.min(self.h));
        let px = unsafe { std::slice::from_raw_parts_mut(self.bits, (self.w * self.h * 4) as usize) };
        for y in t..b {
            for x in l..r {
                let i = ((y * self.w + x) * 4) as usize;
                let c = match sel {
                    Some(s) if x >= s.left - 2 && x < s.right + 2 && y >= s.top - 2 && y < s.bottom + 2 => {
                        if border && (x < s.left || x >= s.right || y < s.top || y >= s.bottom) {
                            ACCENT
                        } else {
                            [self.full[i], self.full[i + 1], self.full[i + 2], 255]
                        }
                    }
                    _ => [self.full[i] / 2, self.full[i + 1] / 2, self.full[i + 2] / 2, 255],
                };
                px[i..i + 4].copy_from_slice(&c);
            }
        }
        if self.freehand && !self.strokes.is_empty() {
            self.paint_strokes(px);
        }
    }
    fn update(&mut self, hwnd: HWND, sel: Option<RECT>, border: bool) {
        let grow = |r: RECT| RECT { left: r.left - 5, top: r.top - 5, right: r.right + 5, bottom: r.bottom + 5 };
        let mut dirty = vec![];
        if let Some(p) = self.prev { dirty.push(grow(p)); }
        if let Some(s) = sel { dirty.push(grow(s)); }
        if dirty.is_empty() && self.freehand {
            dirty.push(RECT { left: 0, top: 0, right: self.w, bottom: self.h });
        }
        for d in &dirty { self.paint(*d, sel, border); }
        self.prev = sel;
        for d in dirty { let _ = unsafe { InvalidateRect(Some(hwnd), Some(&d), false) }; }
    }
    fn reset_mode(&mut self, hwnd: HWND) {
        self.drawing = false;
        self.start = None;
        self.prev = None;
        self.strokes.clear();
        self.paint(RECT { left: 0, top: 0, right: self.w, bottom: self.h }, None, !self.freehand);
        let _ = unsafe { InvalidateRect(Some(hwnd), None, false) };
    }
}

fn point(l: LPARAM) -> (i32, i32) {
    ((l.0 & 0xffff) as i16 as i32, ((l.0 >> 16) & 0xffff) as i16 as i32)
}

fn finish(hwnd: HWND, r: Option<(RECT, bool)>) {
    SNAP.with(|s| {
        if let Some(s) = s.borrow_mut().as_mut() {
            s.done = Some(r);
        }
    });
    let _ = unsafe { DestroyWindow(hwnd) };
}

unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_ERASEBKGND => return LRESULT(1),
        WM_PAINT => {
            let mut ps = PAINTSTRUCT::default();
            let hdc = unsafe { BeginPaint(hwnd, &mut ps) };
            let mut free = true;
            let mut vw = 0;
            SNAP.with(|s| {
                if let Some(s) = s.borrow().as_ref() {
                    free = s.freehand; vw = s.w;
                    let r = ps.rcPaint;
                    let _ = unsafe { BitBlt(hdc, r.left, r.top, r.right - r.left, r.bottom - r.top, Some(s.mem), r.left, r.top, SRCCOPY) };
                }
            });
            unsafe {
                let txt = if free {
                    "Jarvis Stift: Umkreisen / Markieren · Strg halten = mehrere · Tab = Viereck · Esc = Abbruch"
                } else {
                    "Jarvis Viereck: Bereich aufziehen · Tab = Stift-Malwerkzeug · Esc = Abbruch"
                };
                let wide: Vec<u16> = txt.encode_utf16().collect();
                let prev_bk = SetBkMode(hdc, OPAQUE);
                SetBkColor(hdc, COLORREF(0x00181207));
                SetTextColor(hdc, COLORREF(0x00e2ff78));
                let _ = TextOutW(hdc, (vw / 2 - 280).max(20), 14, &wide);
                if prev_bk != 0 { SetBkMode(hdc, BACKGROUND_MODE(prev_bk as u32)); }
            }
            let _ = unsafe { EndPaint(hwnd, &ps) };
            return LRESULT(0);
        }
        WM_LBUTTONDOWN => {
            let p = point(lp);
            SNAP.with(|s| {
                if let Some(s) = s.borrow_mut().as_mut() {
                    if s.freehand {
                        s.drawing = true;
                        s.strokes.push(vec![p]);
                        let sel = bounds_to_rect(freehand_bounds(&s.all_points(), s.w, s.h));
                        s.update(hwnd, sel, false);
                    } else {
                        s.start = Some(p);
                    }
                }
            });
            unsafe { SetCapture(hwnd) };
            return LRESULT(0);
        }
        WM_MOUSEMOVE => {
            let p = point(lp);
            SNAP.with(|s| {
                if let Some(s) = s.borrow_mut().as_mut() {
                    if s.freehand && s.drawing {
                        if let Some(cur) = s.strokes.last_mut() {
                            if cur.last().copied() != Some(p) { cur.push(p); }
                        }
                        let sel = bounds_to_rect(freehand_bounds(&s.all_points(), s.w, s.h));
                        let grow_pt = RECT { left: p.0 - 16, top: p.1 - 16, right: p.0 + 16, bottom: p.1 + 16 };
                        s.update(hwnd, sel, false);
                        s.paint(grow_pt, sel, false);
                        let _ = unsafe { InvalidateRect(Some(hwnd), Some(&grow_pt), false) };
                    } else if let Some(a) = s.start {
                        s.update(hwnd, Some(norm(a, p)), true);
                    }
                }
            });
            return LRESULT(0);
        }
        WM_LBUTTONUP => {
            let p = point(lp);
            let _ = unsafe { ReleaseCapture() };
            let multi = unsafe { GetAsyncKeyState(VK_CONTROL.0 as i32) } < 0;
            enum Act { None, Done(RECT, bool), Clear }
            let act = SNAP.with(|s| {
                let mut g = s.borrow_mut();
                let Some(s) = g.as_mut() else { return Act::None };
                if s.freehand {
                    s.drawing = false;
                    if let Some(cur) = s.strokes.last_mut() {
                        if cur.last().copied() != Some(p) { cur.push(p); }
                    }
                    if multi { return Act::None; }
                    if let Some(r) = bounds_to_rect(freehand_bounds(&s.all_points(), s.w, s.h)) {
                        return Act::Done(r, true);
                    }
                    return Act::Clear;
                }
                match s.start.take().map(|a| norm(a, p)) {
                    Some(r) if r.right - r.left >= 4 && r.bottom - r.top >= 4 => Act::Done(r, false),
                    _ => Act::Clear,
                }
            });
            match act {
                Act::Done(r, free) => finish(hwnd, Some((r, free))),
                Act::Clear => SNAP.with(|s| if let Some(s) = s.borrow_mut().as_mut() { s.reset_mode(hwnd); }),
                Act::None => {}
            }
            return LRESULT(0);
        }
        WM_RBUTTONDOWN => {
            finish(hwnd, None);
            return LRESULT(0);
        }
        WM_KEYDOWN => {
            let k = wp.0;
            if k == VK_ESCAPE.0 as usize { finish(hwnd, None); return LRESULT(0); }
            if k == VK_TAB.0 as usize || k == VK_SPACE.0 as usize {
                SNAP.with(|s| if let Some(s) = s.borrow_mut().as_mut() { s.freehand = !s.freehand; s.reset_mode(hwnd); });
                return LRESULT(0);
            }
            if k == VK_BACK.0 as usize {
                SNAP.with(|s| if let Some(s) = s.borrow_mut().as_mut() { s.reset_mode(hwnd); });
                return LRESULT(0);
            }
            if k == VK_RETURN.0 as usize {
                let done = SNAP.with(|s| {
                    s.borrow().as_ref().and_then(|s| if s.freehand { bounds_to_rect(freehand_bounds(&s.all_points(), s.w, s.h)) } else { None })
                });
                if let Some(r) = done { finish(hwnd, Some((r, true))); }
                return LRESULT(0);
            }
        }
        WM_TIMER => {
            if unsafe { GetAsyncKeyState(VK_ESCAPE.0 as i32) } < 0 {
                finish(hwnd, None);
            }
            return LRESULT(0);
        }
        WM_DESTROY => {
            unsafe { PostQuitMessage(0) };
            return LRESULT(0);
        }
        _ => {}
    }
    unsafe { DefWindowProcW(hwnd, msg, wp, lp) }
}

/// Lets the user circle with a freehand marker (or Tab to drag a rectangle). Returns Some(size) or None on cancel.
pub fn select(file: &str) -> Result<Option<[u32; 2]>, String> {
    let (vx, vy, vw, vh) = unsafe { (GetSystemMetrics(SM_XVIRTUALSCREEN), GetSystemMetrics(SM_YVIRTUALSCREEN), GetSystemMetrics(SM_CXVIRTUALSCREEN), GetSystemMetrics(SM_CYVIRTUALSCREEN)) };
    let shot = grab_screen(RECT { left: vx, top: vy, right: vx + vw, bottom: vy + vh }).ok_or("Couldn't capture the screen.")?;
    let mut full = shot.rgba;
    for p in full.chunks_exact_mut(4) {
        p.swap(0, 2);
    }
    unsafe {
        let screen = GetDC(None);
        let mem = CreateCompatibleDC(Some(screen));
        ReleaseDC(None, screen);
        let bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER { biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32, biWidth: vw, biHeight: -vh, biPlanes: 1, biBitCount: 32, biCompression: BI_RGB.0, ..Default::default() },
            ..Default::default()
        };
        let mut bits: *mut c_void = std::ptr::null_mut();
        let bmp = CreateDIBSection(Some(mem), &bmi, DIB_RGB_COLORS, &mut bits, None, 0).map_err(|e| e.to_string())?;
        let old = SelectObject(mem, bmp.into());
        let mut snap = Snap { full, bits: bits as *mut u8, mem, w: vw, h: vh, freehand: true, drawing: false, strokes: vec![], start: None, prev: None, done: None };
        snap.paint(RECT { left: 0, top: 0, right: vw, bottom: vh }, None, false);
        SNAP.with(|s| *s.borrow_mut() = Some(snap));

        let inst = GetModuleHandleW(None).map_err(|e| e.to_string())?;
        let class = WNDCLASSW {
            lpfnWndProc: Some(proc),
            hInstance: inst.into(),
            lpszClassName: w!("JarvisSnap"),
            hCursor: LoadCursorW(None, IDC_CROSS).unwrap_or_default(),
            ..Default::default()
        };
        RegisterClassW(&class);
        let hwnd = CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW, w!("JarvisSnap"), w!("Jarvis: mark or drag an area"), WS_POPUP, vx, vy, vw, vh, None, None, Some(inst.into()), None)
            .map_err(|e| e.to_string())?;
        let _ = ShowWindow(hwnd, SW_SHOW);
        force_front(hwnd);
        let _ = SetFocus(Some(hwnd));
        SetTimer(Some(hwnd), 1, 50, None);
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        let mut snap = SNAP.with(|s| s.borrow_mut().take()).ok_or("lost the selection")?;
        SelectObject(mem, old);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        let Some(Some((r, is_free))) = snap.done.take() else { return Ok(None) };
        if is_free && !snap.strokes.is_empty() {
            let mut full_drawn = snap.full.clone();
            snap.paint_strokes(&mut full_drawn);
            snap.full = full_drawn;
        }
        let (w, h) = ((r.right - r.left) as usize, (r.bottom - r.top) as usize);
        let mut rgba = Vec::with_capacity(w * h * 4);
        for y in r.top..r.bottom {
            let i = ((y * vw + r.left) * 4) as usize;
            rgba.extend_from_slice(&snap.full[i..i + w * 4]);
        }
        for p in rgba.chunks_exact_mut(4) {
            p.swap(0, 2);
        }
        save(&Shot { w, h, rgba }, file, Some(1568), 90).map(Some)
    }
}
