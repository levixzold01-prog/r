# Vídeo "EU QUERO" (9:16, 30 s)

Animação 3D original: personagem, cenários, trilha e efeitos gerados por código (Blender/Cycles + Python).

    pip install bpy edge-tts scipy pillow opencv-python-headless   # Python 3.13
    cd src
    python voice.py && python art.py && python sound.py            # voz, texturas, áudio
    for i in 0 1 2 3; do python render.py ../frames 608 8 1 todos:$i/4 & done; wait
    python comp.py ../frames ../video_final.mp4                    # legendas, transições, MP4

- `scenes.py`: encenação e câmera de cada plano · `char.py`: personagem · `voice.py`: texto e tempos da narração
- Fonte Poppins sob licença OFL (`fonts/OFL.txt`)
