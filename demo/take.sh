#!/bin/sh
# Records the film and encodes it on the render box: ./demo/take.sh
FF=/home/node/w/node_modules/ffmpeg-static/ffmpeg
cd /home/node/shaders-oss && mkdir -p demo/out
node demo/film.mjs http://127.0.0.1:4173 demo/f ${1:-0} > demo/film.log 2>&1
$FF -loglevel error -y -framerate 30 -i demo/f/%05d.jpg -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 30 -movflags +faststart demo/out/shader-creator.mp4
$FF -loglevel error -y -i demo/out/shader-creator.mp4 -vf "fps=0.5,scale=480:-1,tile=4x5" -frames:v 1 -q:v 3 demo/out/sheet.jpg
echo TAKE_DONE >> demo/film.log
