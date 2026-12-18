# Vídeo TikTok: começar no marketing digital sem experiência

- **Vídeo final:** `marketing-digital-sem-experiencia.mp4` (1080×1920, 30 fps, 60 s, H.264 + AAC)
- Narração: voz neural pt-BR (`tts.py`), com tempo de cada palavra para as legendas e a boca do mascote.
- Trilha, efeitos e mixagem com ducking: sintetizados do zero em `build_audio.py` (sem direitos autorais de terceiros).
- Cena animada (mascote Pixel, telas "gravadas", legendas dinâmicas): `scene.html`, renderizada quadro a quadro por `render.js` (Playwright + ffmpeg).

Para refazer: `python3 tts.py +13% && python3 build_audio.py && node render.js full`
