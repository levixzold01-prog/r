# Vídeo — PRIMEIRA VENDA EM 24HR (60s, vertical 9:16)

| Arquivo | O que é |
|---|---|
| `primeira-venda-24hr-60s.mp4` | Vídeo final: 1080×1920, 30 fps, 60 s, H.264 + AAC, áudio em -14 LUFS (Reels, TikTok, WhatsApp) |
| `legendas.srt` | Legendas sincronizadas palavra a palavra (para subir separado, se a plataforma pedir) |
| `capa-gancho.png` | Capa com o gancho "Você está afastando seus clientes?" |
| `capa-marca.png` | Capa com a marca + botão "Quero começar agora" |

## Roteiro / estrutura

| Tempo | Bloco | Visual |
|---|---|---|
| 0–8,7 s | Chamar atenção | "Você está AFASTANDO seus clientes?" — clientes indo embora, contador caindo; "ERRO Nº 1" e feed cheio de propaganda com faixa "VENDER O TEMPO INTEIRO" |
| 8,7–18 s | Problema | Grade de posts só com anúncios, medidor de interesse despencando; virada para "ESTRATÉGIA INTELIGENTE" (1º atenção → 2º produto) |
| 18–30,5 s | Estratégia | Cartões CONTEÚDO → ANÚNCIO → CONTEÚDO, cada passo destacado no momento em que é narrado |
| 30,5–40,2 s | Como funciona | Celular com Reels: resolve problemas, desperta curiosidade, gera identificação, produto como solução, "sem forçar a venda" |
| 40,2–60 s | Oferta + CTA | Notificações (mensagem, curtidas, venda aprovada) e revelação da marca PRIMEIRA VENDA EM 24HR, com cartão final e botão "Quero começar agora" |

Narração: voz feminina neural pt-BR (Francisca). Trilha e efeitos sonoros originais, sintetizados para este vídeo (sem direitos de terceiros).

## Como gerar de novo (pasta `src/`)

Requisitos: Python 3 (`pip install edge-tts numpy scipy`), Node 18+ com Playwright/Chromium, ffmpeg.

```bash
cd src
npm install && cp node_modules/gsap/dist/gsap.min.js .
python3 tts.py pt-BR-FranciscaNeural "+5%" tts   # narração + tempos de cada palavra (texto em SCENES)
python3 build_timeline.py                        # linha do tempo, legendas.srt e narration.wav
node render.cjs sfx                              # exporta os pontos de efeito sonoro
python3 audio.py && ./mix.sh 0.62 0.42           # trilha, efeitos e mixagem -> final_audio.wav
node render.cjs video 4                          # renderiza os quadros em segs/
ffmpeg -f concat -safe 0 -i segs/list.txt -c copy video_raw.mp4
ffmpeg -i video_raw.mp4 -i final_audio.wav -map 0:v -map 1:a -c:v libx264 -crf 20 -preset slow \
  -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -t 60 final.mp4
```

- Trocar o texto da narração: edite `SCENES` em `tts.py` (as animações se ajustam sozinhas aos novos tempos das palavras-chave).
- Voz masculina: `python3 tts.py pt-BR-AntonioNeural "+5%" tts`.
- Visual, cores e textos na tela: `index.html` (abra no navegador e use `seek(t)` no console para ver qualquer instante).
