#!/bin/zsh
# Compile the public Crafter entry (src/index.ts) to bench/.build/ so that bench.js can load it.
#   bench/build.sh
# Goes through lourd.sh. Fails (and bench.js then runs MobX alone) while src/ does not compile.
PKG=${0:A:h:h}
exec /Users/warfog/dev/_perf-ravioli/lourd.sh /Users/warfog/dev/ravioli-wt-crafter-coeur/node_modules/.bin/tsc \
  --outDir $PKG/bench/.build --rootDir $PKG/src --module commonjs --target ES2019 --lib es2019 \
  --moduleResolution node --strict --esModuleInterop --skipLibCheck --types node $PKG/src/index.ts
