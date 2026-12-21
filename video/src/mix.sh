#!/bin/bash
set -e
MV=${1:-0.30}; SV=${2:-0.42}
FC="[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[v][vsc];[1:a]volume=$MV[m];[m][vsc]sidechaincompress=threshold=0.02:ratio=4:attack=20:release=420:knee=4[md];[2:a]volume=$SV[s];[v][md][s]amix=inputs=3:normalize=0:duration=first,atrim=0:60"
ffmpeg -y -v error -i narration.wav -i music.wav -i sfx.wav -filter_complex "$FC[out]" -map "[out]" -c:a pcm_s24le premix.wav
J=$(ffmpeg -nostats -i premix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g(){ echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -v error -i premix.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,afade=t=out:st=59.4:d=0.6" -ar 48000 -c:a pcm_s16le final_audio.wav
ffmpeg -nostats -i final_audio.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+(I|LRA|Peak):" | head -3
