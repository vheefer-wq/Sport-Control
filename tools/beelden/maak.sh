#!/bin/sh
# Maakt het 3D-model, alle bewegingen en de stilstaande beelden opnieuw. De houdingen staan in poses.py, het lichaam in fig.py.
# Nodig: Node, g++ en Python met numpy, scipy, pillow, scikit-image, fast-simplification en xatlas. CHROME=/pad/naar/chrome als Playwright geen eigen browser heeft.
# Beelden van één oefening: sh maak.sh <id>.
set -e
cd "$(dirname "$0")"
g++ -O3 -march=native -ffast-math vorm.cpp -o vorm -lpthread
node -e "import('../../src/data/exercises.ts').then(({EXERCISES})=>require('node:fs').writeFileSync('ex.json',JSON.stringify(EXERCISES.map(({id,primary,secondary})=>({id,primary,secondary})))))"
python3 export.py
node foto.mjs "$@"
