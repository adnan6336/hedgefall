# Builds public/sfx/bank.mp3 and public/js/bank.js from freely licensed recordings (SOURCES.md) by the recipe in recipe.py.
# python3 build.py <folder with the recordings> [name …]   needs ffmpeg, numpy, scipy. The recordings themselves are not in this repository.
import sys, os, re, subprocess, json, numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d; from scipy.signal import butter, sosfilt, lfilter, bilinear
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); from recipe import R
SRC = os.path.abspath(sys.argv[1]); ONLY = sys.argv[2:]; SR = 48000; OUT = os.path.join(here, '../../public')
files = [os.path.join(d, f) for d, _, L in os.walk(SRC) if '/.git' not in d and '/previews' not in d for f in L if f.lower().endswith(('.wav', '.ogg', '.flac', '.mp3', '.aif', '.oga'))]
used, cache, GR = {}, {}, []
def find(frag):
    c = [f for f in files if frag in f]; e = [f for f in c if f.endswith(frag)] or c
    if not e: raise SystemExit(f'nothing called {frag}')
    pick = sorted(e, key=lambda f: (not f.endswith(('.wav', '.flac')), len(f), f))[0]; used.setdefault(pick, set()); return pick
def load(p):
    if p not in cache: cache[p] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
    return cache[p]
def aw():  # A-weighting: how loud something is to an ear
    f = [20.598997, 107.65265, 737.86223, 12194.217]; p = 2 * np.pi; num = [(p * f[3]) ** 2 * 10 ** (1.9997 / 20), 0, 0, 0, 0]; den = np.polymul([1, 2 * p * f[3], (p * f[3]) ** 2], [1, 2 * p * f[0], (p * f[0]) ** 2]); den = np.polymul(np.polymul(den, [1, p * f[2]]), [1, p * f[1]]); return bilinear(num, den, SR)
B, A = aw()
def rms(x, ms): n = max(1, int(SR * ms / 1000)); return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same') + 1e-14)
def loud(x): return 20 * np.log10(rms(lfilter(B, A, x), 60).max() + 1e-9)
def ramp(x, fi, fo):
    a, b = int(fi * SR), min(len(x), int(fo * SR)); x = x.copy(); a = min(a, len(x))
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x
def speed(x, r):
    if r == 1: return x
    if r > 1: x = sosfilt(butter(6, min(.99, .95 / r), output='sos'), x)
    return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def bees(lo=170, hi=240, V=16):  # one recorded insect becomes a swarm: its wing beat (556 Hz with its overtones) at a hornet's pitch, many voices flying about
    a = load(find('distressedMosquito.wav')); w = np.abs(np.fft.rfft(a * np.hanning(len(a)))); f = np.fft.rfftfreq(len(a), 1 / SR); amp = [w[(f > 556 * k - 40) & (f < 556 * k + 40)].max() for k in range(1, 15)]
    rng = np.random.default_rng(7); ph = rng.uniform(0, 6.28, len(amp)); T = np.arange(4096) / 4096 * 2 * np.pi; table = sum(A * np.sin(k * T + p) for k, (A, p) in enumerate(zip(amp, ph), 1)); table /= np.abs(table).max(); n = int(SR * 3); o = np.zeros(n); t = np.arange(n) / SR
    slow = lambda step, amt: (lambda q: np.interp(t, q, rng.normal(0, amt, len(q))))(np.arange(0, 3 + 2 * step, step))
    for v in range(V):
        f0 = rng.uniform(lo, hi) * np.exp(slow(.22, .07) + slow(.03, .018)); near = np.clip(.12 + np.abs(slow(.35, .55)) ** 1.5, 0, 1.3); y = table[((np.cumsum(f0) / SR + rng.uniform()) % 1 * 4096).astype(int)]; o += (y + .12 * rng.normal(0, 1, n) * np.abs(y)) * near * (1 + slow(.012, .16))
    return sosfilt(butter(3, [120, 7000], 'bp', fs=SR, output='sos'), o) / V ** .5
def layer(spec):
    name, _, o = spec.partition('|'); name = name.strip(); o = dict(q.split('=') for q in o.strip().split(',') if q); g = lambda k, d: float(o.get(k, d))
    x = bees() if name == 'bees' else load(find(name)); x = sosfilt(butter(4, g('hp', 45), 'hp', fs=SR, output='sos'), x)
    if name != 'bees': x = x / (np.abs(x).max() + 1e-9)  # every recording starts from the same level
    e = rms(x, 4); s = int(g('s', 0) * SR)
    if 'pk' in o: s = max(0, int(np.argmax(e)) - int(.006 * SR))
    elif 's' not in o: s = max(0, int(np.argmax(e > e.max() * .035)) - int(.003 * SR))
    x = x[s:]; x = x[:int(g('d', 9) * SR)]; x = x / (np.abs(x).max() + 1e-9)
    if 'rev' in o: x = x[::-1]
    if 'lp' in o: x = sosfilt(butter(4, g('lp', 0), 'lp', fs=SR, output='sos'), x)
    x = speed(x, g('r', 1)); return ramp(x, g('fi', .002), g('fo', .05)) * 10 ** (g('g', 0) / 20), int(g('at', 0) * SR)
def take(spec, L):
    P = [layer(q) for q in spec.split(' + ')]; o = np.zeros(max(len(x) + a for x, a in P))
    for x, a in P: o[a:a + len(x)] += x
    e = rms(o, 10); end = np.nonzero(e > e.max() * .006)[0]; o = o[:end[-1] + 1] if len(end) else o; o = ramp(o, .001, min(.04, len(o) / SR / 4)); o *= 10 ** ((L - loud(o)) / 20)
    n = SR // 1000; k = len(o) // n + 1; e = np.abs(np.pad(o, (0, k * n - len(o)))).reshape(k, n).max(1) / .84  # a soft limiter: looks 5 ms ahead, lets go slowly
    m = np.maximum(maximum_filter1d(e, 11), 1); r = np.exp(-1 / 90)
    for i in range(1, k): m[i] = max(m[i], 1 + (m[i - 1] - 1) * r)
    m = uniform_filter1d(m, 5); GR.append(20 * np.log10(m.max())); return np.clip(o / np.interp(np.arange(len(o)), np.arange(k) * n + n / 2, m), -.89, .89)
def mp3(x, q='5', sr=44100): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(sr), '-c:a', 'libmp3lame', '-q:a', q, '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stdout
if __name__ == '__main__':
    os.makedirs(OUT + '/sfx', exist_ok=True); wav = os.path.join(SRC, 'built'); os.makedirs(wav, exist_ok=True); bank, idx, tot = b'', {}, 0
    for n, d in R.items():
        if ONLY and n not in ONLY: continue
        idx[n] = []
        for i, t in enumerate(d['takes']):
            x = take(t, d['L'])
            if GR[-1] > 5: print(f'  {n} {i}: held down by {GR[-1]:.0f} dB, make it quieter')
            y = mp3(x); idx[n].append([len(bank), len(y)]); bank += y; tot += len(x) / SR; x.astype(np.float32).tofile(f'{wav}/{n}.{i}.f32')
    if not ONLY:
        open(OUT + '/sfx/bank.mp3', 'wb').write(bank); open(OUT + '/js/bank.js', 'w').write('// Made by tools/sfx/build.py: where each sound lies in sfx/bank.mp3 [start, length], one entry per take.\nexport const BANK = ' + json.dumps(idx, separators=(',', ':')).replace('],"', '],\n"') + ';\n')
        json.dump(sorted(os.path.relpath(p, SRC) for p in used), open(os.path.join(SRC, 'used.json'), 'w'), indent=0)
    print(f'{len(idx)} sounds, {sum(map(len, idx.values()))} takes, {tot:.0f} s, {len(bank) / 1024:.0f} KB, {len(used)} recordings used')
