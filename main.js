// One field of 16,000 points. Each section of the page asks it to take a new shape.

const canvas = document.getElementById("field");
const header = document.querySelector("header");
const scenes = [...document.querySelectorAll(".scene")];
const paper = document.querySelector(".page");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = () => innerWidth <= 860;

/* Shapes. Each one fills the same arrays: x, y, z and a color for every point. */

let N = 0, file;

function random(seed) { return () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; }

function shape(place, tilt = 0, spin = 0, roll = 0) {
    const at = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N).fill(1), rnd = random(7);
    const hex = text => { const v = parseInt(text.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
    for (let i = 0; i < N; i++) {
        const p = place(i, rnd);
        at.set([p[0], p[1], p[2] || 0], i * 3);
        tint.set(Array.isArray(p[3]) ? p[3] : hex(p[3]), i * 3);
        size[i] = p[4] ?? 1;
    }
    return { at, tint, size, tilt, spin, roll };
}

// A point somewhere along a rounded rectangle.
function frame(cx, cy, w, h, t) {
    const long = 2 * (w + h), d = t * long;
    if (d < w) return [cx - w / 2 + d, cy + h / 2];
    if (d < w + h) return [cx + w / 2, cy + h / 2 - (d - w)];
    if (d < 2 * w + h) return [cx + w / 2 - (d - w - h), cy - h / 2];
    return [cx - w / 2, cy - h / 2 + (d - 2 * w - h)];
}

const build = {
    portrait: () => shape(i => [file.face[i * 3] / 16000, file.face[i * 3 + 1] / 16000, file.face[i * 3 + 2] / 16000,
        [file.skin[i * 3] / 255, file.skin[i * 3 + 1] / 255, file.skin[i * 3 + 2] / 255], file.face[i * 3 + 2] > 0 && file.face[i * 3 + 1] > -1200 ? 1.32 : 1.15]),

    // The real RiskWatch map. Spare points sit exactly on top of real ones, so every visible dot is a risk.
    risks: () => {
        const colors = ["#58d5ff", "#ffc94d", "#ff8466", "#b9a1ff", "#6be39b", "#ff9ad5", "#a5aede"];
        return shape(i => { const k = i % file.risks; return [(file.map[k * 2] / 65535 - .5) * 2.1, (file.map[k * 2 + 1] / 65535 - .5) * 1.9, 0, colors[file.kind[k]], 1.35]; });
    },

    // Target on the x axis, result on the y axis, plus the line where they are equal.
    factory: () => {
        const line = 1800, X = v => (v - .58) * 3.1, Y = v => (v - .68) * 2;
        return shape((i, r) => {
            if (i < line) { const v = .3 + .56 * i / line; return [X(v), Y(v), 0, "#ffffff", .5]; }
            const k = (i - line) % file.days, goal = file.work[k * 2] / 10000, real = file.work[k * 2 + 1] / 10000;
            const spread = ((k * 73 % 100) / 100 - .5) * .055;
            return [X(Math.max(.3, goal) + spread), Y(real), 0, real >= goal ? "#ffd35c" : "#ffb3a0", 1.9];
        });
    },

    phones: () => {
        const spots = [];
        [5, 6, 6].forEach((count, row) => { for (let k = 0; k < count; k++) spots.push([(k - (count - 1) / 2) * .37, .68 - row * .68]); });
        return shape((i, r) => {
            const s = i % 17, [cx, cy] = spots[s], n = Math.floor(i / 17), all = Math.ceil(N / 17), z = Math.sin(s * 2.1) * .14;
            if (n < all * .5) return [...frame(cx, cy, .29, .58, (n / (all * .5))), z, "#ffffff", .8];
            const bars = 3 + s % 3, b = n % (bars + 1), wide = [.2, .2, .13, .17, .09, .2][(b + s) % 6];
            if (b === 0) return [cx - .1 + r() * .2, cy + .1 + r() * .12, z + .05, ["#7ff0d2", "#ffd35c", "#ffa58f", "#c5dcff"][s % 4], .8];
            return [cx - .1 + r() * wide, cy + .045 - b * .055 + r() * .018, z + .05, "#d3f5ee", .7];
        }, -.12);
    },

    // Time runs outward. Each short arc is one program's turn.
    threads: () => {
        const colors = ["#ffd35c", "#ff8fc7", "#7fe3ff", "#a7f0a0", "#ffffff"];
        return shape((i, r) => {
            const t = Math.sqrt((i + .5) / N), turns = t * 9 * Math.PI * 2, slice = Math.floor(turns / .42), into = turns / .42 - slice;
            if (into > .84) return shapeGap(slice, r);
            const ring = .1 + t * .9 + (r() - .5) * .036;
            return [Math.cos(turns) * ring, Math.sin(turns) * ring, (slice % 5 - 2) * .05, colors[slice % 5], .95];
        }, .3, 0, -.12);
        function shapeGap(slice, r) { const t = (slice + .42) * .42, ring = .1 + t / (18 * Math.PI) * .9 + (r() - .5) * .036; return [Math.cos(t) * ring, Math.sin(t) * ring, (slice % 5 - 2) * .05, colors[slice % 5], .95]; }
    },

    pitch: () => shape((i, r) => {
        const L = 1.28, W = .86, w = "#ffffff", t = r(), part = i / N;
        const flat = (x, y) => [x, 0, y, w, .95];
        const box = (cx, cy, a, b) => { const p = frame(cx, cy, a, b, t); return flat(p[0], p[1]); };
        if (part < .28) return box(0, 0, L * 1.4, W * 1.4);
        if (part < .34) return flat(0, (t - .5) * W * 1.4);
        if (part < .42) return flat(Math.cos(t * 6.283) * .19, Math.sin(t * 6.283) * .19);
        const side = i % 2 ? 1 : -1;
        if (part < .54) return box(side * (L * .7 - .165), 0, .33, .83);
        if (part < .6) return box(side * (L * .7 - .055), 0, .11, .38);
        if (part < .64) { const p = frame(side * (L * .7 + .03), 0, .06, .15, t); return [p[0], .07 * r(), p[1], w, .9]; }
        if (part < .9) return [(r() - .5) * L * 1.4, 0, (r() - .5) * W * 1.4, (Math.floor((i * 7919 % 1000) / 100) % 2) ? "#3fa368" : "#2f8c56", .75];
        // A cross from the wing into the box.
        const p = (part - .9) / .1;
        if (p < .8) { const a = p / .8; return [.25 + a * .62, .62 * Math.sin(a * Math.PI) * .75 + .02, .62 - a * .62, "#ffd35c", .7 + a * .7]; }
        const a = r() * 6.283, b = Math.acos(2 * r() - 1), R = .045;
        return [.87 + R * Math.sin(b) * Math.cos(a), .045 + R * Math.cos(b), R * Math.sin(b) * Math.sin(a), "#ffffff", 1.1];
    }, .62),

    // The word "hi", drawn once off screen, then filled with points and given some depth.
    hi: () => {
        const page = document.createElement("canvas"), ink = page.getContext("2d", { willReadFrequently: true });
        page.width = 480; page.height = 400;
        ink.font = "900 380px Anybody, Arial Black";
        ink.textAlign = "center";
        ink.fillText("hi", 240, 330);
        const seen = ink.getImageData(0, 0, 480, 400).data, spots = [];
        for (let y = 0; y < 400; y += 2) for (let x = 0; x < 480; x += 2) if (seen[(y * 480 + x) * 4 + 3] > 120) spots.push([x, y]);
        const colors = ["#ffffff", "#ffd35c", "#ff8fc7", "#7fe3ff"];
        return shape((i, r) => {
            const [x, y] = spots[Math.floor(r() * spots.length)], layer = Math.min(3, Math.floor(i / N * 5));
            return [(x + r() * 2 - 240) / 215, (190 - y - r() * 2) / 215, (layer - 1.5) * .15, colors[3 - layer], layer === 3 ? 1.15 : .8];
        });
    }
};

/* Drawing */

const VERTEX = `
attribute vec3 a; attribute vec3 b; attribute vec3 ca; attribute vec3 cb; attribute float sa; attribute float sb; attribute float r;
uniform float t; uniform vec2 turnA; uniform vec2 turnB; uniform vec2 tiltA; uniform vec2 tiltB; uniform vec2 rollA; uniform vec2 rollB;
uniform vec2 scale; uniform vec2 shift; uniform vec2 mouse; uniform float dot; uniform float lift; uniform float ratio;
varying vec3 tint;
vec3 turn(vec3 p, vec2 y, vec2 x, vec2 z) {
    p.xy = vec2(p.x * z.y - p.y * z.x, p.x * z.x + p.y * z.y);
    p.xz = vec2(p.x * y.y + p.z * y.x, p.z * y.y - p.x * y.x);
    p.yz = vec2(p.y * x.y - p.z * x.x, p.z * x.y + p.y * x.x);
    return p;
}
void main() {
    float k = clamp(t * 1.55 - r * .55, 0., 1.);
    k = k * k * (3. - 2. * k);
    vec3 from = turn(a, turnA, tiltA, rollA), to = turn(b, turnB, tiltB, rollB);
    vec3 p = mix(from, to, k);
    float mid = k * (1. - k) * 4.;
    float w = r * 40.;
    p += mid * lift * vec3(sin(w), cos(w * 1.7), sin(w * 2.3)) * (.18 + .3 * r);
    float deep = 1. / (1. - p.z * .28);
    vec2 at = p.xy * scale * deep + shift;
    vec2 away = (at - mouse) * vec2(ratio, 1.);
    float push = exp(-dot2(away)) ;
    at += normalize(away + 1e-4) / vec2(ratio, 1.) * push * .075;
    gl_Position = vec4(at, 0., 1.);
    gl_PointSize = dot * mix(sa, sb, k) * deep * (1. + push * .8);
    tint = mix(ca, cb, k);
}`.replace("varying vec3 tint;", "varying vec3 tint;\nfloat dot2(vec2 v) { return (v.x * v.x + v.y * v.y) * 34.; }").replace(/uniform float dot;/, "uniform float dotSize;").replace("gl_PointSize = dot *", "gl_PointSize = dotSize *");
const FRAGMENT = `
precision mediump float; varying vec3 tint;
void main() { float d = length(gl_PointCoord - .5); float alpha = smoothstep(.5, .36, d); gl_FragColor = vec4(tint * alpha, alpha); }`;

const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
const flat = gl ? null : canvas.getContext("2d");       // computers without WebGL get the same shapes, drawn more simply
const mouse = { x: 9, y: 9, gx: 9, gy: 9, tx: 0, ty: 0, sx: 0, sy: 0 };
let program, buffers = {}, uniforms = {}, shapes = {}, pair = "", now = 0, goal = 0, time = 0, last = 0;

function upload(name, values, size) {
    const slot = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name] ||= gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
}

const get = k => shapes[scenes[k].dataset.shape] ||= build[scenes[k].dataset.shape]();
const u = (name, ...v) => gl[`uniform${v.length}f`](uniforms[name] ??= gl.getUniformLocation(program, name), ...v);

function size() {
    const ratio = gl ? Math.min(devicePixelRatio || 1, 2) : 1;
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
}

// How far down the page we are, counted in scenes: 0 is the portrait, 1 is RiskWatch, 1.5 is halfway to the next.
function progress() {
    let p = 0;
    for (let k = 1; k < scenes.length; k++) {
        const top = scenes[k].getBoundingClientRect().top / innerHeight;
        p += Math.min(1, Math.max(0, (.92 - top) / .7));
    }
    return p;
}

const rgb = hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
const colors = scenes.map(s => rgb(s.dataset.color));

function paint(stamp) {
    requestAnimationFrame(paint);
    const step = Math.min(.05, (stamp - last) / 1000 || .016);
    last = stamp;
    if (document.hidden) return;
    goal = progress();
    now += (goal - now) * (still ? 1 : 1 - Math.exp(-step * 7));
    if (Math.abs(goal - now) < .0004) now = goal;

    const k = Math.min(scenes.length - 2, Math.floor(now)), t = now - k;
    const mix = colors[k].map((v, i) => Math.round(v + (colors[k + 1][i] - v) * t * t * (3 - 2 * t)));
    document.documentElement.style.setProperty("--live", `rgb(${mix})`);

    if (!N) return;
    const cover = paper.getBoundingClientRect();
    if (cover.top <= 0 && cover.bottom >= innerHeight) return;       // the white page hides the field
    if (!still) time += step;
    if (gl && pair !== `${k}`) {
        const a = get(k), b = get(k + 1);
        upload("a", a.at, 3); upload("b", b.at, 3); upload("ca", a.tint, 3); upload("cb", b.tint, 3); upload("sa", a.size, 1); upload("sb", b.size, 1);
        pair = `${k}`;
    }
    for (const [to, from] of [["x", "gx"], ["y", "gy"]]) mouse[to] += (mouse[from] - mouse[to]) * (1 - Math.exp(-step * 12));
    for (const [to, from] of [["sx", "tx"], ["sy", "ty"]]) mouse[to] += (mouse[from] - mouse[to]) * (1 - Math.exp(-step * 3.5));

    const wide = innerWidth / innerHeight, phone = small();
    const fit = phone ? Math.min(.46, wide * .84) : Math.min(.8, wide * .43);
    const angles = s => {
        const y = (still ? 0 : Math.sin(time * .5) * .1) + mouse.sx * .32 + time * s.spin, x = s.tilt + mouse.sy * -.16;
        return [Math.sin(y), Math.cos(y), Math.sin(x), Math.cos(x), Math.sin(time * s.roll), Math.cos(time * s.roll)];
    };
    const A = angles(get(k)), B = angles(get(k + 1));
    if (flat) return paintFlat(get(k), get(k + 1), A, B, t, fit, phone);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    u("turnA", A[0], A[1]); u("tiltA", A[2], A[3]); u("turnB", B[0], B[1]); u("tiltB", B[2], B[3]); u("rollA", A[4], A[5]); u("rollB", B[4], B[5]);
    u("t", t); u("lift", still ? 0 : 1); u("ratio", wide);
    u("scale", fit / wide, fit);
    u("shift", phone ? 0 : .47, phone ? .4 : -.02);
    u("mouse", mouse.x, mouse.y);
    u("dotSize", canvas.height * fit * .0074);
    gl.drawArrays(gl.POINTS, 0, N);
}

// The vertex shader's math, done on the processor for every second point.
function paintFlat(a, b, A, B, t, fit, phone) {
    const w = canvas.width, h = canvas.height, unit = fit * h / 2, cx = w / 2 * (phone ? 1 : 1.47), cy = h / 2 * (phone ? .6 : 1.02), dot = h * fit * .0074 * 1.25;
    const place = (s, i, v) => {
        let x = s.at[i * 3] * v[5] - s.at[i * 3 + 1] * v[4], y = s.at[i * 3] * v[4] + s.at[i * 3 + 1] * v[5], z = s.at[i * 3 + 2];
        [x, z] = [x * v[1] + z * v[0], z * v[1] - x * v[0]];
        [y, z] = [y * v[3] - z * v[2], z * v[3] + y * v[2]];
        return [x, y, z];
    };
    flat.clearRect(0, 0, w, h);
    for (let i = 0; i < N; i += 2) {
        let m = Math.min(1, Math.max(0, t * 1.55 - (i * .618 % 1) * .55));
        m = m * m * (3 - 2 * m);
        const p = m < 1 ? place(a, i, A) : null, q = m > 0 ? place(b, i, B) : null;
        const x = p ? q ? p[0] + (q[0] - p[0]) * m : p[0] : q[0], y = p ? q ? p[1] + (q[1] - p[1]) * m : p[1] : q[1], z = p ? q ? p[2] + (q[2] - p[2]) * m : p[2] : q[2];
        const deep = 1 / (1 - z * .28), s = m < .5 ? a : b, d = dot * s.size[i] * deep;
        flat.fillStyle = `rgb(${s.tint[i * 3] * 255 | 0},${s.tint[i * 3 + 1] * 255 | 0},${s.tint[i * 3 + 2] * 255 | 0})`;
        flat.fillRect(cx + x * unit * deep - d / 2, cy - y * unit * deep - d / 2, d, d);
    }
}

async function start() {
    const raw = await (await fetch("assets/shapes.bin?v=2")).arrayBuffer();
    const [points, risks, days] = new Uint16Array(raw, 0, 3);
    let at = 6;
    const take = (Kind, count) => { const part = new Kind(raw, at, count); at += part.byteLength + part.byteLength % 2; return part; };
    file = { risks, days, face: take(Int16Array, points * 3), skin: take(Uint8Array, points * 3), map: take(Uint16Array, risks * 2), kind: take(Uint8Array, risks), work: take(Uint16Array, days * 2) };
    N = points;
    size();
    // Build the later shapes while the reader looks at the first one.
    scenes.forEach((_, k) => setTimeout(() => get(k), 300 + k * 60));
    if (!gl) return;
    program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const rnd = random(99);
    upload("r", Float32Array.from({ length: N }, rnd), 1);
}

/* Page behavior */

const links = [...document.querySelectorAll("nav a")];
function follow() {
    const line = innerHeight * .4;
    let current = "top";
    document.querySelectorAll("main > section").forEach(s => { if (s.getBoundingClientRect().top <= line) current = s.id; });
    if (["forecast", "carlog", "nachos"].includes(current)) current = "work";
    links.forEach(a => a.hash === `#${current}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    const box = paper.getBoundingClientRect();
    header.classList.toggle("dark", box.top < 40 && box.bottom > 40);
}
addEventListener("scroll", follow, { passive: true });
addEventListener("resize", () => { size(); follow(); });
addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    const x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2;
    if (mouse.gx > 5) { mouse.x = x; mouse.y = y; }
    Object.assign(mouse, { gx: x, gy: y, tx: x, ty: y });
});
document.documentElement.addEventListener("pointerleave", () => Object.assign(mouse, { gx: 9, gy: 9, x: 9, y: 9, tx: 0, ty: 0 }));

document.getElementById("copy").addEventListener("click", async event => {
    try { await navigator.clipboard.writeText("ericarmijos1@gmail.com"); event.target.textContent = "Copied"; }
    catch { event.target.textContent = "Select and copy"; }
    setTimeout(() => { event.target.textContent = "Copy"; }, 2000);
});

now = goal = progress();
follow();
start().catch(console.error);
requestAnimationFrame(paint);
