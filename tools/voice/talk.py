"""Speaks lines with the open Kokoro voice model (Apache 2.0) and keeps the time of every word."""
import ctypes, os, re, sys
import numpy as np, onnxruntime as ort, espeakng_loader

HERE = os.path.dirname(os.path.abspath(__file__)); MODEL = os.environ.get('KOKORO', os.path.join(HERE, '..', 'model'))
RATE = 24000
SYMBOLS = {'$':0,';':1,':':2,',':3,'.':4,'!':5,'?':6,'—':9,'…':10,'"':11,'(':12,')':13,'“':14,'”':15,' ':16,'\u0303':17,'ʣ':18,'ʥ':19,'ʦ':20,'ʨ':21,'ᵝ':22,'A':24,'I':25,'O':31,'Q':33,'S':35,'T':36,'W':39,'Y':41,'ᵊ':42,'a':43,'b':44,'c':45,'d':46,'e':47,'f':48,'h':50,'i':51,'j':52,'k':53,'l':54,'m':55,'n':56,'o':57,'p':58,'q':59,'r':60,'s':61,'t':62,'u':63,'v':64,'w':65,'x':66,'y':67,'z':68,'ɑ':69,'ɐ':70,'ɒ':71,'æ':72,'β':75,'ɔ':76,'ɕ':77,'ç':78,'ɖ':80,'ð':81,'ʤ':82,'ə':83,'ɚ':85,'ɛ':86,'ɜ':87,'ɟ':90,'ɡ':92,'ɥ':99,'ɨ':101,'ɪ':102,'ʝ':103,'ɯ':110,'ɰ':111,'ŋ':112,'ɳ':113,'ɲ':114,'ɴ':115,'ø':116,'ɸ':118,'θ':119,'œ':120,'ɹ':123,'ɾ':125,'ɻ':126,'ʁ':128,'ɽ':129,'ʂ':130,'ʃ':131,'ʈ':132,'ʧ':133,'ʊ':135,'ʋ':136,'ʌ':138,'ɣ':139,'ɤ':140,'χ':142,'ʎ':143,'ʒ':147,'ʔ':148,'ˈ':156,'ˌ':157,'ː':158,'ʰ':162,'ʲ':164,'ᵻ':177}

lib = ctypes.cdll.LoadLibrary(espeakng_loader.get_library_path())
lib.espeak_Initialize(1, 0, espeakng_loader.get_data_path().encode(), 0)
lib.espeak_TextToPhonemes.restype = ctypes.c_char_p
lib.espeak_TextToPhonemes.argtypes = [ctypes.POINTER(ctypes.c_char_p), ctypes.c_int, ctypes.c_int]

# From eSpeak's letters to the ones the voice was trained with.
SHARED = [('a^ɪ','I'),('a^ʊ','W'),('d^ʒ','ʤ'),('e^ɪ','A'),('t^ʃ','ʧ'),('ɔ^ɪ','Y'),('ə^l','ᵊl'),('ʔˌn\u0329','tᵊn'),('ʔn\u0329','tᵊn'),('ʔn','tᵊn'),('ʔ','t'),('ʲ',''),('ɚ','əɹ'),('r','ɹ'),('x','k'),('ç','k'),('ɐ','ə'),('ɬ','l'),('\u0303','')]
def sounds(text, british):
    assert lib.espeak_SetVoiceByName(b'en-gb-x-rp' if british else b'en-us') == 0
    p = ctypes.c_char_p(text.encode()); out = []
    while p.value:
        r = lib.espeak_TextToPhonemes(ctypes.byref(p), 1, 0x02 | 0x80 | (ord('^') << 8))
        out.append((r or b'').decode())
    s = ' '.join(out).strip()
    for a, b in SHARED: s = s.replace(a, b)
    s = re.sub(r'(\S)\u0329', r'ᵊ\1', s)
    if british: s = s.replace('əɹ','ə').replace('e^ə','ɛː') if s.endswith('əɹ') else re.sub(r'əɹ(?=[ ,.]|$)', 'ə', s).replace('e^ə','ɛː')
    if british: s = s.replace('iə','ɪə').replace('ə^ʊ','Q').replace('o^ʊ','Q')
    else: s = s.replace('o^ʊ','O').replace('ɜːɹ','ɜɹ').replace('ɜː','ɜɹ').replace('ɪə','iə').replace('ː','')
    return s.replace('^','').replace('ɾ','T')

# Names said the way they are said, and signs read out loud.
SAY = {'spaCy':'spˈAsi', 'Zarrar':'zəɹˈɑːɹ', "Zarrar's":'zəɹˈɑːɹz', 'Muhammad':'mʊhˈæməd', 'Shabbir':'ʃəbˈɪəɹ', 'Sargodha':'sɑːɹɡˈQdə', 'LoralaiOps':'lˌɔːɹəlˈIˌɒps', 'Loralai':'lˌɔːɹəlˈI', 'Kaamlo':'kˈɑːmlQ', 'NafaFlow':'nˈæfəflˌQ', 'Xinfo':'zˈɪnfQ', 'SignalR':'sˈɪɡnəlˌɑː', 'Bifrost':'bˈIfɹɒst', 'Redux':'ɹˈiːdʌks', 'Blazor':'blˈAzə', 'Vercel':'vɜːsˈɛl', 'Contra':'kˈɒntɹə', 'Plaid':'plˈæd', 'lantern':'lˈæntən'}
READ = {'C#':'see sharp', 'CLI':'C L I', 'CSV':'C S V', '.NET':'dot net', 'ASP.NET':'A S P dot net', 'Next.js':'next J S', 'API':'A P I', 'APIs':'A P eyes', 'SQL':'sequel', 'MySQL':'my sequel', 'PostgreSQL':'postgres', 'SQLite':'sequel light', 'AWS':'A W S', 'S3':'S three', 'R2':'R two', 'BUH':'B U H', 'CSS':'C S S', 'PDF':'P D F', 'AI':'A I', 'SaaS':'sass', 'FastAPI':'fast A P I', 'WebRTC':'web R T C', 'JSON':'jason', 'SEO':'S E O', 'SMS':'S M S', "'26":'twenty six', '2022':'twenty twenty two', '2023':'twenty twenty three', '2024':'twenty twenty four', '2025':'twenty twenty five', '+92':'plus nine two', '325':'three two five', '092':'zero nine two', '0503':'zero five zero three', 'zarrar768@gmail.com':'zuh-rar seven six eight at g mail dot com', 'TypeScript':'type script', 'JavaScript':'java script', 'InkRush':'ink rush', 'WebAssembly':'web assembly', '&':'and'}
def spell(text, british):
    """Sounds of every written word, so that each keeps its own time."""
    out, run = [], []
    def flush():  # small words are read together, so that they are said the weak way
        if not run: return
        got = sounds(' '.join(c for _, c, _ in run), british).split()
        if len(got) != len(run): got = [sounds(c, british).replace(' ', '') for _, c, _ in run]
        for (a, c, b), g in zip(run, got): out.append(a + g + b)
        run.clear()
    for w in text.split(' '):
        a, core, b = re.match(r'^(["(“]*)(.*?)([,.;:!?)”"—…]*)$', w).groups()
        own = SAY.get(core) or (sounds(READ[core], british) if core in READ else None)
        if own is None: run.append((a, core, b))
        else: flush(); out.append(a + (own if british else own.replace('Q', 'O').replace('ː', '')) + b)
        if b: flush()
    flush()
    return out

def add_output(data, name):  # one more result of the model: how long every sound lasts
    n = name.encode(); value = b'\x0a' + bytes([len(n)]) + n
    graph = b'\x62' + bytes([len(value)]) + value
    return data + b'\x3a' + bytes([len(graph)]) + graph
_net = None
def net():
    global _net
    if _net is None:
        o = ort.SessionOptions(); o.log_severity_level = 3
        _net = ort.InferenceSession(add_output(open(os.path.join(MODEL, 'model_fp16.onnx'), 'rb').read(), '/encoder/Clip_output_0'), o, providers=['CPUExecutionProvider'])
    return _net
def style(mix):
    return sum(np.fromfile(os.path.join(MODEL, f'{n}.bin'), np.float32).reshape(-1, 1, 256) * k for n, k in mix.items())

def speak(text, mix, speed=1.0, british=False):
    """Returns the sound and, for every word, when it starts (seconds)."""
    words = spell(text, british); look = style(mix)
    parts, part = [], []
    for i, w in enumerate(words):
        part.append((i, w))
        if len(' '.join(x for _, x in part)) > 190 and w[-1] in '.!?' : parts.append(part); part = []
    if part: parts.append(part)
    sound, starts, at = [], [0.0] * len(words), 0.0
    for part in parts:
        ids, first = [0], {}
        for k, (i, w) in enumerate(part):
            if k: ids.append(16)
            first[i] = len(ids); ids += [SYMBOLS[c] for c in w if c in SYMBOLS]
        ids.append(0)
        for slip in (0, .006, -.006, .013, -.013, .021, -.021, .03, -.03, .045, -.045):  # the small model breaks on some lengths: a hair faster or slower helps
            wave, long = net().run([net().get_outputs()[0].name, '/encoder/Clip_output_0'], {'input_ids': np.array([ids], np.int64), 'style': look[min(len(ids) - 2, 509)].astype(np.float32), 'speed': np.array([speed + slip], np.float32)})
            if np.isfinite(wave).all(): break
        else: raise RuntimeError('no clean sound for: ' + text)
        wave, long = wave.reshape(-1).astype(np.float32), long.reshape(-1).astype(np.float64)
        per = len(wave) / long.sum(); begin = np.concatenate([[0], np.cumsum(long)]) * per / RATE
        for i in first: starts[i] = at + float(begin[first[i]])
        sound.append(wave); at += len(wave) / RATE
    return np.concatenate(sound), starts, words
