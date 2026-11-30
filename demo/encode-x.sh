#!/bin/sh
# Encode the X cut to ~4.5 MB: two-pass H.264 at a bitrate sized from the frame count.
# usage: sh demo/encode-x.sh <frames-dir> <out.mp4> [target-MB]
set -e
IN=${1:-demo/fx}; OUT=${2:-demo/out/shader-creator-x.mp4}; MB=${3:-4.4}
FF=${FFMPEG:-/home/node/w/node_modules/ffmpeg-static/ffmpeg}
N=$(ls "$IN" | wc -l)
# kbit/s = MB * 8192 / seconds, minus a little for the container
K=$(awk -v mb="$MB" -v n="$N" 'BEGIN{printf "%d", mb*8192/(n/30)*0.97}')
mkdir -p "$(dirname "$OUT")"; cd "$(dirname "$OUT")" >/dev/null; OD=$(pwd); cd - >/dev/null
for p in 1 2; do
  $FF -y -loglevel error -framerate 30 -i "$IN/%05d.jpg" -c:v libx264 -preset slower -tune film -b:v ${K}k -maxrate $((K*2))k -bufsize $((K*2))k \
    -pix_fmt yuv420p -profile:v high -g 60 -pass $p -passlogfile "$OD/x264" -movflags +faststart -an $( [ $p = 1 ] && echo "-f mp4 /dev/null" || echo "$OUT" )
done
rm -f "$OD"/x264*
ls -l "$OUT"; echo "kbps $K frames $N"
