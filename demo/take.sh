#!/bin/sh
# Records the film and encodes it on the render box: ./demo/take.sh
cd /home/node/shaders-oss && mkdir -p demo/out
node demo/film.mjs http://127.0.0.1:4173 demo/f ${1:-0} > demo/film.log 2>&1
./demo/encode.sh
echo TAKE_DONE >> demo/film.log
