"""A minute for felt keys, paper and sine partials. All sounds are synthesized."""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io.wavfile import write

rate = 48_000
duration = 60
count = duration * rate
rng = np.random.default_rng(415)
mix = np.zeros((count, 2))
tau = 2 * np.pi

def clock(length):
    return np.arange(round(length * rate)) / rate

def noise(t, lo=270, hi=6600):
    samples = rng.normal(0., 1., len(t))
    sos = butter(2, [lo, hi], btype="bandpass", fs=rate, output="sos")
    return sosfilt(sos, samples)

def emit(start, samples, pan=0):
    i = round(start * rate)
    v = samples[:max(0, count-i)]
    if len(v):
        a = (pan + 1) * np.pi/4
        mix[i:i+len(v), 0] += v*np.cos(a)
        mix[i:i+len(v), 1] += v*np.sin(a)

def hz(note):
    return 440*2**((note-69)/12)

def tap(start, pan=0, level=.19):
    t = clock(.105)
    wood = rng.uniform(440, 645)
    grain = noise(t, 940, 7000) * np.exp(-t*205)
    knock = np.sin(tau * wood*t) + .66*np.sin(tau*wood*1.87*t)
    touch = grain*.81 + knock*np.exp(-t*156)*.6
    emit(start, level*touch*(1-np.exp(-t*5300)), pan)
    emit(start+.016, level*noise(t, 250, 1900)*np.exp(-t*171)*.4, pan*.7)

def key(start, note, level=.5, pan=0, sustain=1.):
    # A slightly inharmonic, softly damped tine and a very quiet detuned string.
    f = hz(note)
    t = clock(6.8*sustain)
    partials = [(1,.83,1.15),(2.003,.32,.82),(2.997,.097,.52),(4.04,.105,.27),(5.02,.06,.19),(6.21,.025,.145)]
    sound = np.zeros_like(t)
    for ratio, weight, decay in partials:
        w = tau*f*ratio
        phase = w*t + .026*np.sin(tau*.7*t)
        sound += weight*np.sin(phase)*np.exp(-t/(decay*sustain))
    sound *= 1-np.exp(-t/.008)
    sound += noise(t, 110, 3400)*.043*np.exp(-t*48)
    emit(start, sound*level, pan)
    emit(start+.009, level*.21*np.sin(tau*(f+.46)*t)*np.exp(-t/(1.55*sustain))*(1-np.exp(-t/.025)), -pan*.75)

def swell(start, length, notes, volume=.11):
    t = clock(length)
    breath = np.sin(np.pi*t/length)**1.7
    for i, note in enumerate(notes):
        f = hz(note)
        amp = breath*(.87+.13*np.cos(i+tau*t*.167)) * volume/(1+.46*i)
        for sign in [-1, 1]:
            phase = tau*(f+sign*f*.0019)*t + .18*np.sin(tau*.29*t+i)
            s = np.sin(phase) + .24*np.sin(2.004*phase+.4) + .077*np.sin(3*phase+.59)
            emit(start, amp*s, sign*(.33+i*.1))

def brush(start, length, amount=.08, pan=.5):
    t = clock(length)
    a = np.sin(t*np.pi/length)**2.7
    sweep = noise(t, 210, 3600) * a + noise(t, 2300, 7700)*a*a*.28
    emit(start, sweep*amount, pan)
    emit(start+.023, noise(t, 450, 2150)*a*amount*.78, -pan)

for event in [
    (0, 8.6, [38,57,64], .068), (4.9, 9.3, [35,54,62,69], .093),
    (10.8, 10.6, [31,50,57,66], .091), (16.9, 9.3, [40,52,59,66], .082),
    (21., 7.3, [33,57,61,71], .108), (25.5, 7.7, [38,57,64], .092),
    (29.2, 8.8, [35,54,62,69], .07), (32.5, 11.8, [31,50,59,69], .135),
    (37.4, 12.1, [40,52,59,66], .112), (42.5, 10.2, [33,57,62,71], .117),
    (46.4, 11.4, [35,54,61,69], .107), (51.45, 8.27, [38,57,64,66], .101)
]:
    swell(*event)

for event in [
    (.23, 50,.32,-.23), (1.59,69,.30,-.27), (2.14,76,.23,.08), (2.75,73,.22,.29),
    (4.96,57,.29,.18), (6.47,47,.51,-.11), (6.59,66,.29,-.25),
    (6.76,69,.225,.13), (6.94,76,.18,.33), (9.83,74,.207,-.12),
    (11.82,55,.31,-.16), (12.96,67,.39,-.15), (13.91,71,.289,.11),
    (14.81,69,.3,-.09), (15.83,74,.295,.11), (16.91,78,.181,.23),
    (18.99,52,.49), (19.09,71,.23,-.1), (19.2,76,.17,.2),
    (21.68,57,.4,-.23), (22.55,64,.36,.03), (23.61,71,.29,-.19),
    (25.16,73,.32,.36), (27.26,50,.425), (27.3,69,.24,.1),
    (29.4,62,.16,-.38), (30.62,69,.189,.02), (31.36,66,.22,.14),
    (33.61,43,.38,-.07), (34.67,62,.32,.15), (35.11,69,.16,-.34),
    (36.63,71,.28,-.27), (37.94,66,.302,-.14), (39.14,76,.18,.25),
    (40.71,52,.4), (40.9,64,.23,-.08), (41.19,71,.22,.32),
    (41.67,78,.13,-.42), (42.34,83,.092,.37), (44.06,69,.3,-.23),
    (45.31,74,.285,.21), (46.85,64,.269,.1), (47.57,61,.29,.19),
    (48.53,69,.23,.31), (50.64,73,.243,-.28), (51.12,76,.18,.2),
    (52.92,50,.443), (53.13,69,.273,-.27), (53.34,76,.212,.19),
    (54.31,78,.145,.3), (56.92,62,.239,-.13), (57.11,69,.157,.17),
    (57.29,76,.102,.1)
]:
    key(*event)

for time, pan in [(.25,-.41),(.92,-.23),(1.17,-.19),(1.57,-.1),(2.14,.03),(2.76,.2),(3.22,.4),
                  (3.05,.14),(3.42,.21),(4.24,.26),(6.45,.16),(8.05,.27),(10.01,.08),(11.67,-.07),(12.98,.07),(13.9,-.03),(14.82,.14),
                  (15.83,-.09),(23.26,-.06),(23.79,.02),(24.24,.07),(24.79,.11),(37.83,-.27),(40.56,-.39),(51.96,.17)]:
    tap(time,pan,.105)
for start, n, pan in [(30.71,6,-.16),(31.29,7,.03),(31.85,6,.16)]:
    for i in range(n):
        tap(start+(i+1)/19+rng.uniform(-.003,.003), pan, rng.uniform(.034,.096))

for event in [(3.9,.89,.044,-.22),(5.7,1.73,.057,.35),(8.51,1.36,.024,.13),
              (17.44,1.98,.07,-.25),(26.21,1.53,.059,.2),(33.16,3.78,.041,.47),
              (37.56,1.92,.046,-.16),(40.23,1.67,.057,-.4),(43.27,1.34,.026,.2),
              (46.14,2.24,.03,-.45),(49.52,1.43,.023,.08),(51.98,1.68,.056,.23)]:
    brush(*event)

# A small, dark room, with different early reflections at each ear.
t = clock(2.81)
dry = mix.copy()
for channel in (0, 1):
    impulse = noise(t, 170, 6200)*np.exp(-t*2.87)*(1-np.exp(-t*34))
    impulse[:782] = 0.
    impulse *= .19/np.linalg.norm(impulse)
    for i, refl in enumerate([.017,.035,.043,.081,.145,.25]):
        impulse[int((refl+channel*.006)*rate)] += .119*.74**i
    mix[:,channel] += fftconvolve(dry[:,channel]*.77+dry[:,1-channel]*.23,impulse)[:count]
mix = sosfilt(butter(2, 37, btype="highpass", fs=rate, output="sos"),mix,axis=0)
mix = np.tanh(mix*1.61)*.85
mix[-2*rate:] *= np.cos(np.linspace(0,np.pi/2,rate*2))[:,None]**2
write(sys.argv[1], rate, np.round(32767*mix).astype("<i2"))
