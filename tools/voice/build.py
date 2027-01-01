# Builds public/voice/<hero>.mp3 and public/js/voices.js from ten recordings, one per hero, with his twelve lines one after the other.
# python3 build.py <folder with gnomon.wav …>   needs ffmpeg with rubberband, numpy, scipy, soundfile. The recordings themselves are not in
# this repository. CUT says where the parts of each line lie (seconds, found by listening to them with speech recognition).
import json, os, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, iirpeak, lfilter, fftconvolve, bilinear, resample_poly
here = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(here, '../../public'); R = 44100; rng = np.random.default_rng(7)
KEYS = ['pick', 'q', 'e', 'r', 'kill', 'kill2', 'fall', 'back', 'win', 'find', 'shout', 'hurt']
PAUSE = dict(pick=.34, q=.32, e=.3, r=.30, kill2=.24, fall=.34, back=.24, find=.28)  # inside a line; the actors waited much longer
LEVEL = dict(r=1.5, shout=-1, hurt=-2, fall=-1, find=-.5)  # dB louder or softer than an ordinary line
CUT = json.load(open(os.path.join(here, 'cut.json')))
sos = lambda x, kind, f, n=2: sosfilt(butter(n, f, kind, fs=R, output='sos'), x)
def peak(x, f, q, g): b, a = iirpeak(f, q, fs=R); return x + g * lfilter(b, a, x)
def room(x, sec, wet, dull): n = int(R * sec); ir = sos(rng.normal(size=n) * np.exp(-6 * np.linspace(0, 1, n)), 'low', dull); ir /= np.sqrt(np.sum(ir ** 2)); y = wet * fftconvolve(x, ir); y[:len(x)] += x; return y
def helmet(x, line):
    """A voice in a brass ball under water: no deep and no sharp end, two ringing tones, and bubbles where it fits."""
    y = sos(sos(x, 'high', 150), 'low', 5200); d = int(.0034 * R); z = y.copy()
    for k in range(1, 4): z[d * k:] += y[:-d * k] * .26 ** k * (-1 if k % 2 else 1)
    z = peak(peak(peak(z, 640, 9, .30), 1480, 12, .28), 2600, 1.4, .9)
    if line in ('e', 'fall', 'back', 'hurt'):
        n = int(.5 * R); z = np.concatenate([z, np.zeros(n)]); top = np.abs(y).max()
        for i in range(7 if line != 'hurt' else 4): s = len(z) - n + int((-.1 + i * .065 + rng.random() * .03) * R); m = int(.045 * R); t = np.arange(m) / R; f = 380 + 90 * i + rng.random() * 200; z[s:s + m] += .13 * top * np.sin(2 * np.pi * (f * t + f * 7 * t ** 2)) * np.sin(np.pi * np.arange(m) / m) ** 2
    return room(z, .22, .09, 3000)
def straw(x, line): h = sos(rng.normal(size=len(x)), 'band', [2200, 7000]); e = np.sqrt(np.maximum(0, sos(x ** 2, 'low', 30, 1))); return sos(x, 'high', 120) + .16 * h * e  # every word rustles a little
def tempo(x, r):
    return x if r == 1 else np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={r}:transients=crisp:formant=preserved', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)
HERO = {  # lowest tone that belongs to the voice, presence, how much faster, effect
    'gnomon': (60, .35, 1.14, None), 'fathom': (70, 0, 1, helmet), 'flick': (130, .2, 1, None), 'neva': (150, .1, 1, None), 'tatters': (70, .5, 1, straw), 'rollo': (70, .45, 1, None), 'wick': (100, .25, 1, None), 'morel': (120, .3, 1.08, None), 'digby': (90, .3, 1, None), 'saffi': (110, .25, 1, None)}
def kweight(x):
    f = [1681.97, 38.135]; K = np.tan(np.pi * f[0] / R); Q = .7071752; Vh = 10 ** (3.999843 / 20); Vb = Vh ** .499666; a0 = 1 + K / Q + K * K; y = lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x); K = np.tan(np.pi * f[1] / R); Q = .5003270; a0 = 1 + K / Q + K * K; return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y)
def loud(x):
    """How loud the spoken part is, like the broadcasting standard BS.1770 but with 100 ms blocks, so that a short shout can be measured too."""
    y = kweight(np.pad(x, (0, R // 10))); n = R // 10; h = n // 4; e = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, max(1, len(y) - n), h)]) + 1e-12; e = e[e > e.max() * 10 ** -1.6]; return -.691 + 10 * np.log10(e.mean())
def even(x):
    """A gentle compressor: in the noise of a fight the soft end of a sentence has to be heard as well."""
    e = np.sqrt(np.maximum(1e-9, sos(x ** 2, 'low', 12, 1))); t = np.sqrt(np.mean(x[np.abs(x) > np.abs(x).max() * .05] ** 2)); g = np.where(e > t * .12, (e / t) ** -.35, (.12) ** -.35); return x * np.minimum(g, 2.4)
def limit(x, top=.89):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    n = R // 1000; k = len(x) // n + 1; m = np.maximum(maximum_filter1d(np.abs(np.pad(x, (0, k * n - len(x)))).reshape(k, n).max(1) / top, 11), 1); r = np.exp(-1 / 70)
    for i in range(1, k): m[i] = max(m[i], 1 + (m[i - 1] - 1) * r)
    return np.clip(x / np.interp(np.arange(len(x)), np.arange(k) * n + n / 2, uniform_filter1d(m, 5)), -top, top), 20 * np.log10(m.max())
def line(m, key, name, parts):
    low, air, fast, fx = HERO[key]; P = []
    for a, b, fade in parts: p = m[int(a * R):int(b * R)].copy(); f = int(.006 * R); p[:f] *= np.linspace(0, 1, f); f = int(fade * R); p[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; P.append(p)
    x = P[0]
    for (a, b, _), p, q in zip(parts[1:], P[1:], parts): x = np.concatenate([x, np.zeros(int(min(a - q[1], PAUSE.get(name, .3)) * R)), p])
    x = tempo(even(sos(x, 'high', low)), fast); x = peak(x, 3000, 1, air) if air else x; x = fx(x, name) if fx else x; x = x * 10 ** ((-17 + LEVEL.get(name, 0) - loud(x)) / 20); x, held = limit(x); f = int(.02 * R); x[-f:] *= np.linspace(1, 0, f); return x, held
if __name__ == '__main__':
    os.makedirs(OUT + '/voice', exist_ok=True); idx, tot = {}, 0; wav = sys.argv[2] if len(sys.argv) > 2 else None
    for key, L in CUT.items():
        m, r = sf.read(f'{sys.argv[1]}/{key}.wav'); assert r == R; m = m.mean(1) if m.ndim > 1 else m; bank, idx[key] = b'', []
        for name, (text, parts) in zip(KEYS, L):
            x, held = line(m, key, name, parts); y = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
            idx[key].append([len(bank), len(y), round(len(x) / R, 2), text]); bank += y; tot += len(x) / R
            if held > 6: print(f'  {key} {name}: held down by {held:.0f} dB')
            if wav: sf.write(f'{wav}/{key}.{name}.wav', x, R)
        open(f'{OUT}/voice/{key}.mp3', 'wb').write(bank); print(key, len(bank) // 1024, 'KB')
    open(OUT + '/js/voices.js', 'w').write('// Made by tools/voice/build.py: the lines of every hero, where they lie in voice/<hero>.mp3: [start, length, seconds, words].\nexport const LINES = ' + json.dumps(KEYS) + ';\nexport const VOICES = {\n' + ',\n'.join(f'  {k}: {json.dumps(v, ensure_ascii=False)}' for k, v in idx.items()) + '\n};\n'); print(f'{tot:.0f} s')
