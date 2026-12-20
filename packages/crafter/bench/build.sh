#!/bin/zsh
# Compile the public Crafter entry (src/index.ts) to bench/.build/ so that bench.js can load it.
#   bench/build.sh [folder]      default folder: bench/.build; e.g. bench/.build-$(git rev-parse --short HEAD)
# Then: node bench/bench.js --crafter <folder>. Goes through lourd.sh. Fails (and bench.js then runs MobX
# alone) while src/ does not compile.
PKG=${0:A:h:h}
OUT=${1:-$PKG/bench/.build}
OUT=${OUT:A}
exec /Users/warfog/dev/_perf-ravioli/lourd.sh /Users/warfog/dev/ravioli-wt-crafter-coeur/node_modules/.bin/tsc \
  --outDir $OUT --rootDir $PKG/src --module commonjs --target ES2019 --lib es2019 \
  --moduleResolution node --useDefineForClassFields false --strict --esModuleInterop --skipLibCheck --types node $PKG/src/index.ts
