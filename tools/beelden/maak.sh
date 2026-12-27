#!/bin/sh
# Maakt alle beelden en bewegingen opnieuw. Nodig: Node, g++, Python met numpy, pillow, scikit-image en fast-simplification.
# Eén oefening: sh maak.sh <id>. De houdingen staan in poses.py.
set -e
cd "$(dirname "$0")"
g++ -O3 -march=native -ffast-math beeld.cpp -o r
g++ -O3 -march=native -ffast-math afstand.cpp -o sd -lpthread
node -e "import('../../src/data/exercises.ts').then(({EXERCISES})=>require('node:fs').writeFileSync('ex.json',JSON.stringify(EXERCISES.map(({id,primary,secondary})=>({id,primary,secondary})))))"
python3 make.py 800 "$@"
python3 thumb.py "$@"
python3 export.py
